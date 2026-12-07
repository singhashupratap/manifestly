-- Manifestly production database.
-- Run once: Supabase dashboard -> SQL Editor -> paste this file -> Run
-- (or `npx supabase db push` with the Supabase CLI linked to your project).
-- Safe to run again: every statement is idempotent.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Profiles: one row per signed-in customer, created automatically on sign-up.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text,
  display_name  text,
  provider      text,
  platform      text,             -- ios | android
  app_version   text,
  country       text,             -- device region, e.g. IN, US
  locale        text,
  timezone      text,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "profiles: insert own" on public.profiles;
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name, provider)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_app_meta_data ->> 'provider'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Cloud backup: the customer's whole app state (affirmations, journal, vision
--    board, streaks, reminders, settings) as one JSON document per customer.
--    Photos and voice recordings go to the private `user-media` storage bucket.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.user_backups (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  data           jsonb not null,
  schema_version int not null default 1,
  platform       text,
  app_version    text,
  media_count    int not null default 0,
  updated_at     timestamptz not null default now(),
  constraint user_backups_size check (pg_column_size(data) < 5000000)
);

alter table public.user_backups enable row level security;

drop policy if exists "backups: own rows" on public.user_backups;
create policy "backups: own rows" on public.user_backups
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit)
values ('user-media', 'user-media', false, 52428800)
on conflict (id) do nothing;

-- Each customer may only touch files under a folder named after their own user id.
drop policy if exists "user-media: own folder read" on storage.objects;
create policy "user-media: own folder read" on storage.objects
  for select to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "user-media: own folder insert" on storage.objects;
create policy "user-media: own folder insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "user-media: own folder update" on storage.objects;
create policy "user-media: own folder update" on storage.objects
  for update to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "user-media: own folder delete" on storage.objects;
create policy "user-media: own folder delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'user-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Analytics events sent by the app (write-only for the app; you read them with SQL).
--    No affirmation, journal or vision text is ever sent — only event names and small props.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.events (
  id           bigint generated always as identity primary key,
  user_id      uuid default auth.uid() references auth.users (id) on delete set null,
  anon_id      text not null,     -- random install id, also set for guests
  name         text not null check (char_length(name) <= 64),
  props        jsonb not null default '{}'::jsonb check (pg_column_size(props) < 4000),
  platform     text,
  app_version  text,
  country      text,
  client_ts    timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists events_name_created_idx on public.events (name, created_at desc);
create index if not exists events_created_idx on public.events (created_at desc);
create index if not exists events_user_idx on public.events (user_id, created_at desc);
create index if not exists events_anon_idx on public.events (anon_id, created_at desc);

alter table public.events enable row level security;

-- Guests (anon key) and signed-in customers may add events, but never read them back,
-- and a signed-in customer cannot write events for someone else.
drop policy if exists "events: insert" on public.events;
create policy "events: insert" on public.events
  for insert to anon, authenticated
  with check (user_id is null or user_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Subscriptions, filled by the RevenueCat webhook (supabase/functions/revenuecat-webhook).
--    The app never writes here. app_user_id is the Supabase user id for signed-in buyers.
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.subscription_events (
  id            text primary key,   -- RevenueCat event id (dedupes retries)
  type          text not null,      -- INITIAL_PURCHASE, RENEWAL, CANCELLATION, EXPIRATION, ...
  app_user_id   text not null,
  user_id       uuid,
  product_id    text,
  period_type   text,               -- TRIAL | NORMAL | INTRO
  store         text,               -- APP_STORE | PLAY_STORE
  environment   text,               -- SANDBOX | PRODUCTION
  country_code  text,
  currency      text,
  price         numeric,            -- in the buyer's currency
  price_usd     numeric,            -- RevenueCat's USD conversion, for revenue totals
  event_at      timestamptz not null,
  expires_at    timestamptz,
  raw           jsonb not null,
  received_at   timestamptz not null default now()
);

create index if not exists subscription_events_user_idx on public.subscription_events (app_user_id, event_at desc);
create index if not exists subscription_events_type_idx on public.subscription_events (type, event_at desc);

create table if not exists public.subscriptions (
  app_user_id   text primary key,
  user_id       uuid,               -- Supabase user id when app_user_id is one
  product_id    text,
  store         text,
  status        text not null,      -- trial | active | cancelled (still has access) | billing_issue | expired
  period_type   text,
  environment   text,
  country_code  text,
  expires_at    timestamptz,
  first_purchase_at timestamptz,
  last_event_at timestamptz,        -- ignore webhooks that arrive out of order
  updated_at    timestamptz not null default now()
);

alter table public.subscription_events enable row level security;
alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions: read own" on public.subscriptions;
create policy "subscriptions: read own" on public.subscriptions
  for select to authenticated using (user_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Ready-made reports in a private `analytics` schema (not reachable from the app).
--    Open SQL Editor and run e.g.:  select * from analytics.daily_active_users limit 30;
-- ─────────────────────────────────────────────────────────────────────────────
create schema if not exists analytics;
revoke all on schema analytics from anon, authenticated;

create or replace view analytics.daily_active_users as
select date_trunc('day', created_at)::date as day,
       count(distinct anon_id) as active_devices,
       count(distinct user_id) as active_signed_in,
       count(*) as events
from public.events
group by 1
order by 1 desc;

create or replace view analytics.new_installs as
select date_trunc('day', first_seen)::date as day, platform, country, count(*) as installs
from (
  select anon_id, min(created_at) as first_seen,
         (array_agg(platform order by created_at))[1] as platform,
         (array_agg(country order by created_at))[1] as country
  from public.events
  group by anon_id
) firsts
group by 1, 2, 3
order by 1 desc, installs desc;

-- Of the devices first seen on a day, how many came back 1, 7 and 30 days later.
create or replace view analytics.retention as
with firsts as (
  select anon_id, min(created_at)::date as cohort from public.events group by anon_id
),
days as (
  select distinct anon_id, created_at::date as day from public.events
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
from public.events
where created_at > now() - interval '30 days'
  and name in ('app_open', 'onboarding_complete', 'sign_in', 'paywall_view', 'purchase_success')
group by name
order by devices desc;

create or replace view analytics.feature_usage_30d as
select name as event, count(*) as times, count(distinct anon_id) as devices
from public.events
where created_at > now() - interval '30 days'
group by name
order by devices desc;

create or replace view analytics.revenue_daily as
select date_trunc('day', event_at)::date as day,
       count(*) filter (where type = 'INITIAL_PURCHASE' and period_type = 'TRIAL') as trials_started,
       count(*) filter (where type = 'INITIAL_PURCHASE' and period_type <> 'TRIAL') as new_paid,
       count(*) filter (where type = 'RENEWAL') as renewals,
       count(*) filter (where type = 'CANCELLATION') as cancellations,
       round(coalesce(sum(price_usd) filter (where type in ('INITIAL_PURCHASE', 'RENEWAL', 'NON_RENEWING_PURCHASE')), 0), 2) as revenue_usd
from public.subscription_events
where environment = 'PRODUCTION'
group by 1
order by 1 desc;

create or replace view analytics.active_subscribers as
select status, product_id, store, count(*) as customers
from public.subscriptions
where environment = 'PRODUCTION'
  and (expires_at is null or expires_at > now())
group by 1, 2, 3
order by customers desc;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. API access. New Supabase projects can be created with "Grant API access to new
--    tables automatically" turned off, so grant exactly what the app needs here.
--    Row-level security above still limits every customer to their own rows.
-- ─────────────────────────────────────────────────────────────────────────────
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.user_backups to authenticated;
grant insert on public.events to anon, authenticated;
grant select on public.subscriptions to authenticated;
grant all on public.profiles, public.user_backups, public.events, public.subscriptions, public.subscription_events to service_role;
