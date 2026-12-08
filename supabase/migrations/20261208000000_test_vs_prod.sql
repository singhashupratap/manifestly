-- Keep test builds out of the reports.
-- Run once after 20261207000000_production.sql: SQL Editor -> paste -> Run. Safe to run again.
--
-- The app tags every event with props.app_env (development | preview | staging | production).
-- Events sent before this change have no tag and count as production.
-- Test purchases are already separate: RevenueCat marks them environment = 'SANDBOX'
-- and the revenue / subscriber reports only count 'PRODUCTION'.

create or replace view analytics.prod_events as
select * from public.events
where coalesce(props ->> 'app_env', 'production') = 'production';

-- Everything your test builds sent, to check what testers did.
create or replace view analytics.test_events as
select * from public.events
where coalesce(props ->> 'app_env', 'production') <> 'production';

-- Signed-in accounts that have only ever used test builds (your own test logins).
create or replace view analytics.test_accounts as
select p.id, p.email, p.created_at, max(e.created_at) as last_test_event
from public.profiles p
join public.events e on e.user_id = p.id
group by p.id, p.email, p.created_at
having bool_and(coalesce(e.props ->> 'app_env', 'production') <> 'production');

create or replace view analytics.daily_active_users as
select date_trunc('day', created_at)::date as day,
       count(distinct anon_id) as active_devices,
       count(distinct user_id) as active_signed_in,
       count(*) as events
from analytics.prod_events
group by 1
order by 1 desc;

create or replace view analytics.new_installs as
select date_trunc('day', first_seen)::date as day, platform, country, count(*) as installs
from (
  select anon_id, min(created_at) as first_seen,
         (array_agg(platform order by created_at))[1] as platform,
         (array_agg(country order by created_at))[1] as country
  from analytics.prod_events
  group by anon_id
) firsts
group by 1, 2, 3
order by 1 desc, installs desc;

-- Of the devices first seen on a day, how many came back 1, 7 and 30 days later.
create or replace view analytics.retention as
with firsts as (
  select anon_id, min(created_at)::date as cohort from analytics.prod_events group by anon_id
),
days as (
  select distinct anon_id, created_at::date as day from analytics.prod_events
)
select f.cohort,
       count(distinct f.anon_id) as installs,
       round(100.0 * count(distinct d1.anon_id) / nullif(count(distinct f.anon_id), 0), 1) as day1_pct,
       round(100.0 * count(distinct d7.anon_id) / nullif(count(distinct f.anon_id), 0), 1) as day7_pct,
       round(100.0 * count(distinct d30.anon_id) / nullif(count(distinct f.anon_id), 0), 1) as day30_pct
from firsts f
left join days d1  on d1.anon_id  = f.anon_id and d1.day  = f.cohort + 1
left join days d7  on d7.anon_id  = f.anon_id and d7.day  = f.cohort + 7
left join days d30 on d30.anon_id = f.anon_id and d30.day = f.cohort + 30
group by f.cohort
order by f.cohort desc;

-- Onboarding -> paywall -> trial/purchase funnel for the last 30 days.
create or replace view analytics.funnel_30d as
select name as step, count(distinct anon_id) as devices
from analytics.prod_events
where created_at > now() - interval '30 days'
  and name in ('app_open', 'onboarding_complete', 'sign_in', 'paywall_view', 'purchase_success')
group by name
order by devices desc;

create or replace view analytics.feature_usage_30d as
select name as event, count(*) as times, count(distinct anon_id) as devices
from analytics.prod_events
where created_at > now() - interval '30 days'
group by name
order by devices desc;

revoke all on all tables in schema analytics from anon, authenticated;
