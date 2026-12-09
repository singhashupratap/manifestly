# Going live: payments, database, analytics and backups

This guide takes Manifestly from Demo Mode to a real App Store / Google Play app, step by step.
Follow it in order. Each part says what it costs and what you get.

| Part | What it gives you | Service | Cost to start |
| --- | --- | --- | --- |
| 1 | Store accounts so you can publish | Apple Developer, Google Play Console | Apple $99/year, Google $25 once |
| 2 | Your own app id | `app.json` | free |
| 3 | Sign-in, database, SQL, cloud backup | Supabase | Free to test, **Pro $25/month for launch** |
| 4 | Subscriptions and theme packs | App Store + Google Play billing, via RevenueCat | RevenueCat is free until your revenue grows |
| 5 | Build and publish | EAS (Expo) | free tier is enough |
| 6 | Analyse with SQL | Supabase SQL Editor | included |
| 7 | Backups (yours and your customers') | Supabase + this app | included in Supabase Pro |

---

## Read this first: Apple Pay / Google Pay vs in-app purchase

Pro and theme packs are **digital content**. Apple (App Review Guideline 3.1.1) and Google
(Payments policy) **require** them to be sold through their own in-app purchase system. Taking that
money through Apple Pay, Google Pay, Razorpay, Stripe or UPI links inside the app gets the app
rejected or removed.

That is still exactly what customers experience as "paying with Apple / Google": the purchase sheet
charges the card, UPI, wallet balance or carrier billing saved in their Apple ID / Google account.

- The app already does this through **RevenueCat** (`src/services/purchases.ts`).
- Apple and Google keep **15%** of each sale if you join Apple's Small Business Program and stay
  under $1M a year on Google; subscriptions on Google are 15% anyway.
- They pay you monthly into your bank account.
- They also handle refunds, local taxes and invoices.

---

## Testing vs production builds

Every build says what it is: Profile → bottom line shows e.g. `Manifestly 1.0.0 · Demo build`.
Only the store build shows no label.

| Build | Command | Login | Purchases | Who it is for |
| --- | --- | --- | --- | --- |
| Development | `npx expo run:android` | demo (`123456`) unless `.env` has Supabase keys | demo store | you, while coding |
| Demo APK (`preview`) | `npx eas-cli build -p android --profile preview` | always demo, code `123456` | demo store, free | friends on WhatsApp |
| Staging APK (`staging`) | `npx eas-cli build -p android --profile staging` | **real email code** | real Play billing (license testers) | you, before release |
| Production (`production`) | `npx eas-cli build -p android --profile production` | **real email code** | real Play billing | Play Store |

Rules built into the app:
- Staging and production never accept `123456` and never unlock Pro for free. If keys are
  missing, sign-in and purchases say "not available" and Guest still works; the EAS build log
  warns which keys are missing.
- Keys live in EAS, not in the code: expo.dev → project → **Environment variables**. Put the
  Supabase and RevenueCat keys in the **preview** environment (used by staging) and the
  **production** environment. Optionally use a second Supabase project for staging so test
  accounts never mix with real customers.
- **Test data vs real customers.** Every event carries the build type (`props.app_env`).
  Run `supabase/migrations/20261208000000_test_vs_prod.sql` once; after that the `analytics`
  reports count only production builds. `analytics.test_events` and `analytics.test_accounts`
  show what your test builds did. Test purchases are marked `SANDBOX` by RevenueCat and never
  count as revenue. For a full split, use a second Supabase project for staging and put its keys
  in the EAS **preview** environment and your local `.env`.
- Play test purchases need the app on a Play testing track once and your Gmail added under
  Play Console → Settings → **License testing**.


## 1. Store accounts

1. **Apple Developer Program**: <https://developer.apple.com/programs/enroll/> ($99/year).
   - An individual account shows your own name as the seller.
   - An organisation account shows your company name, but needs a D-U-N-S number.
   - Then in App Store Connect:
     - Agreements, Tax and Banking: accept the **Paid Apps** agreement and add your bank and tax details. In-app purchases do not work until this is done.
     - Business: join the **App Store Small Business Program** (15% instead of 30%).
2. **Google Play Console**: <https://play.google.com/console/signup> ($25 once).
   - Set up a payments profile to sell.
   - A new *personal* account must run a **closed test with at least 12 testers for 14 days**
     before it can publish to production. Start this early.

## 2. Your own app id (done)

`app.json` uses `com.ashutoshsingh.manifestly` for both the iOS bundle id and the Android package.
It can never change once the app is in a store; `name` (shown under the icon) can change any time.

## 3. Supabase: sign-in, database, cloud backup

1. Create a project at <https://supabase.com/dashboard>.
   - Pick a region close to your users (e.g. Mumbai for India).
   - Save the database password somewhere safe.
2. **Create the tables:** open **SQL Editor**, paste the whole of
   `supabase/migrations/20261207000000_production.sql`, and click **Run**. It creates:

   | Table / place | Holds |
   | --- | --- |
   | `profiles` | one row per signed-in customer: platform, app version, country, last seen |
   | `user_backups` | each customer's app data (affirmations, journal, vision board, streak, reminders, settings) |
   | storage bucket `user-media` | each customer's photos and voice recordings, private to them |
   | `events` | anonymous usage events for analytics (never affirmation / journal text) |
   | `subscriptions`, `subscription_events` | every trial, purchase, renewal, cancellation (from RevenueCat) |
   | schema `analytics` | ready-made reports (see part 6) |

   Every table has row-level security: a customer can only ever read or change their own rows, and
   nobody can read `events` through the app.
3. **Sign-in providers** (Authentication → Sign In / Providers):
   - **Email (6-digit code):** on by default. See **"Email login codes"** just below.
   - **Apple:** follow <https://supabase.com/docs/guides/auth/social-login/auth-apple>.
     - Add your bundle id as a Client ID (native sign-in on iPhone).
     - Add a Services ID plus key for the web flow on Android.
   - **Google:** follow <https://supabase.com/docs/guides/auth/social-login/auth-google> (web client id and secret).
     The button stays hidden in real-login builds until you set `EXPO_PUBLIC_GOOGLE_SIGN_IN=true`
     (in `.env` and in the EAS environments).
   - Authentication → URL Configuration:
     - **Site URL**: `manifest://auth/callback` (the default `http://localhost:3000` sends people to
       an error page after Google sign-in if anything is off).
     - **Redirect URLs**: add `manifest://auth/callback` and `manifest://**`.
   #### Email login codes

   How it works: the app calls Supabase → Supabase emails a 6-digit code → the user types it →
   Supabase checks it. Nothing to host yourself. `123456` only works in demo builds.

   1. Authentication → Sign In / Providers → **Email**: enabled, **Email OTP Length = 6**,
      **Email OTP Expiration = 600** seconds.
   2. Authentication → Emails → Templates. In both **Magic Link** and **Confirm signup**, the body
      must show the code. Replace the body with:

      ```html
      <h2>Your Manifestly login code</h2>
      <p>Enter this code in the app:</p>
      <p style="font-size:28px;letter-spacing:6px"><strong>{{ .Token }}</strong></p>
      <p>It expires in 10 minutes. If you did not ask for it, ignore this email.</p>
      ```

      Subject: `Your Manifestly code: {{ .Token }}`
   3. **Custom SMTP (needed before launch).** Supabase's built-in mailer sends only a couple of
      emails per hour and only to your own team. Authentication → Emails → **SMTP Settings**:
      - No domain yet: **Brevo** (free, 300 emails/day). Verify your sender address
        (e.g. `care.manifestly@gmail.com`), then copy its SMTP host `smtp-relay.brevo.com`, port
        `587`, login and SMTP key into Supabase.
      - Own domain: **Resend** or Amazon SES (better delivery, add their DNS records).
      - Type SMTP passwords only into the Supabase dashboard, never into chat or the repo.
   4. Authentication → Rate Limits: keep "emails sent" at a sensible number (e.g. 30/hour).
   5. Test with a **staging** build (below): enter your email, the code arrives, sign-in works.

4. **Deploy the server functions** from your computer, inside the project folder:

   ```bash
   npx supabase login
   ```

   ```bash
   npx supabase link --project-ref <your-project-ref>
   ```

   ```bash
   npx supabase functions deploy delete-account
   ```

   ```bash
   npx supabase functions deploy revenuecat-webhook --no-verify-jwt
   ```

   ```bash
   npx supabase secrets set REVENUECAT_WEBHOOK_SECRET=<make-up-a-long-random-string>
   ```

5. **Upgrade to Pro ($25/month) before launch.**
   - Free projects pause after a week without traffic.
   - Free projects have no downloadable daily backups.
6. Copy **Project URL** and **anon public key** (Project Settings → API). You need them in part 5.

## 4. In-app purchases (App Store + Google Play via RevenueCat)

1. **Create the products** with exactly these ids (the app looks for them):

   | Product id | Type |
   | --- | --- |
   | `manifest_pro_monthly` | auto-renewing subscription, with a 7-day free-trial introductory offer |
   | `manifest_pro_yearly` | auto-renewing subscription (same group), with a 7-day free trial |
   | `manifest_theme_pack_cosmic`, `_golden`, `_ocean`, `_forest`, `_luxe` | non-consumable (iOS) / one-time product (Android) |

   - App Store Connect → your app → Subscriptions / In-App Purchases.
   - Play Console → Monetize → Products. On Android, add a base plan plus a free-trial offer.
   - Set prices per country there; Apple and Google convert and show local prices.
2. **RevenueCat** (<https://app.revenuecat.com>): create a project, then:
   - Add an **App Store app**: bundle id plus an In-App Purchase key from App Store Connect → Users and Access → Integrations.
   - Add a **Play Store app**: package name plus a service-account JSON, following RevenueCat's guide.
   - **Products:** import all the ids above.
   - **Entitlement** `pro`: attach both subscriptions, not the theme packs.
   - **Offering** `default`: package `$rc_monthly` → monthly, `$rc_annual` → yearly. Make it the current offering.
   - **API keys:** copy the iOS and Android *public* SDK keys.
   - **Integrations → Webhooks:**
     - URL: `https://<your-project-ref>.supabase.co/functions/v1/revenuecat-webhook`
     - Authorization header: `Bearer <the same random string from part 3>`
     - Send a test event. It appears in `subscription_events`.
3. Sign-in links purchases to the customer. The app logs in to RevenueCat with the Supabase user id,
   so each subscription row in your database points at a `profiles.id`.

## 5. Production keys, build and publish

1. Store the keys in EAS so production builds get them:

   ```bash
   npx eas-cli env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value https://<ref>.supabase.co --visibility plaintext
   ```

   Repeat that command for each of these:
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   - `EXPO_PUBLIC_REVENUECAT_IOS_KEY`
   - `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`
   - `EXPO_PUBLIC_PRIVACY_URL`
   - `EXPO_PUBLIC_TERMS_URL`
   - `EXPO_PUBLIC_SUPPORT_EMAIL`
   - `EXPO_PUBLIC_APP_STORE_ID` (after the App Store record exists)

   These are public client keys, so `plaintext` is fine. Never put the Supabase **service_role** key
   in the app. The `production` profile in `eas.json` already turns Demo Mode off.
2. **Privacy policy and terms:** live on GitHub Pages from the public repo `singhashupratap/manifestly-legal`, and already the app's defaults:
   - Privacy Policy: <https://singhashupratap.github.io/manifestly-legal/privacy/>
   - Terms of Use: <https://singhashupratap.github.io/manifestly-legal/terms/>
   - Support email: `care.manifestly@gmail.com`
   - To edit them, change the HTML files in `manifestly-legal` and push. That repo must stay **public**, with Settings → Pages set to *Deploy from a branch → main / (root)*, so this app repo can be private.
   - **App Store "App Privacy":** declare email (account), user content (backup, linked to the user),
     purchases, and product interaction (analytics, not used for tracking).
   - **Country detection:** the app asks a free IP-to-country service (api.country.is, with ipapi.co
     and Cloudflare as fallbacks) once a week to show local prices. Say this in the policy:
     "we use your IP address to find your country for pricing; it is not stored".
   - **Play "Data safety":** the same data, encrypted in transit; users can request deletion
     (Profile → Delete account).
3. Build and send to the stores:

   ```bash
   npx eas-cli build --platform ios --profile production
   ```

   ```bash
   npx eas-cli submit --platform ios
   ```

   ```bash
   npx eas-cli build --platform android --profile production
   ```

   ```bash
   npx eas-cli submit --platform android
   ```

   - iOS goes to **TestFlight** first.
   - Test a real purchase with a **Sandbox tester** (App Store Connect → Users and Access → Sandbox).
     Sandbox subscriptions renew every few minutes.
   - Android goes to a testing track first: use **License testers** (Play Console → Settings) to buy without being charged.
4. Fill in the store listings (screenshots, description, keywords), then submit for review.
5. Small fixes later (text, screens, logic) can ship without a store review:

   ```bash
   npx eas-cli update --channel production --message "Fix typo"
   ```

   New native libraries, icon or name changes still need a new build.

## 6. Analyse your app with SQL

Open Supabase → **SQL Editor** and run any of these. Save the ones you like as snippets.

```sql
-- Daily active devices, signed-in users and events
select * from analytics.daily_active_users limit 30;

-- New installs per day, by platform and country
select * from analytics.new_installs limit 60;

-- Day-1 / Day-7 / Day-30 retention per install day
select * from analytics.retention limit 30;

-- Onboarding -> sign-in -> paywall -> purchase funnel (last 30 days)
select * from analytics.funnel_30d;

-- Which features people actually use
select * from analytics.feature_usage_30d;

-- Trials, new paid, renewals, cancellations and revenue (USD) per day
select * from analytics.revenue_daily limit 30;

-- Current subscribers by plan and store
select * from analytics.active_subscribers;

-- Trial -> paid conversion
select count(*) filter (where period_type = 'TRIAL') as trials,
       count(*) filter (where status = 'active' and period_type = 'NORMAL') as paying_now
from subscriptions where environment = 'PRODUCTION';

-- Which paywall reason converts best
select props->>'reason' as reason, count(distinct anon_id) as saw_paywall
from events where name = 'paywall_view' and created_at > now() - interval '30 days'
group by 1 order by 2 desc;

-- Top countries this month
select country, count(distinct anon_id) as devices
from events where created_at > date_trunc('month', now())
group by 1 order by 2 desc;
```

The app sends these events (`src/services/analytics.ts`):

- **Start and account:** `app_open`, `onboarding_complete`, `sign_in`
- **Paywall and buying:** `paywall_view`, `purchase_success`, `purchase_failed`, `restore_success`
- **Using the app:** `ritual_complete`, `chant_complete`, `affirmation_created`, `vision_item_added`, `journal_entry_added`, `recording_saved`, `streak_milestone`
- **Backup:** `backup_created`, `backup_restored`

Add one with a single line: `track('event_name', { any: 'small props' })`.

For charts, connect any SQL dashboard tool to the database connection string (Project Settings →
Database), for example Metabase, Looker Studio or Grafana. Use a read-only role.

## 7. Backups

### Your customers' data (built into the app)

- **Who gets it:** every signed-in customer (Apple, Google or email). Guests are asked to create a
  free account to turn it on.
- **What is saved:**
  - Affirmations, vision boards (photos plus text), journal and voice recordings
  - Theme Studio photos and the profile photo
  - Streak, chant counts, reminders and settings
- **When:** automatically when the customer leaves the app (at most once an hour, and only if
  something changed), before signing out, and from **Profile → Cloud backup → Back up now**.
- **New phone:** after signing in, the app finds the backup and asks *"Restore it on this phone?"*.
  A fresh install never overwrites an existing backup by itself.
- **Pro subscription:** it belongs to the customer's Apple / Google account, so it comes back with
  **Restore purchases**, even without our backup.
- **Delete account:** removes the backup rows and all their files.

### Your database (do this as the owner)

- **Supabase Pro** takes a **daily backup** automatically and keeps it for 7 days (Database →
  Backups). You can restore from there with one click.
- For "undo to any minute", add the **Point-in-Time Recovery** add-on later, when revenue justifies it.
- **Extra copy you own:** once a week, download a full dump to your computer (needs
  [PostgreSQL client tools](https://www.postgresql.org/download/), e.g. `brew install libpq`). Use
  the connection string from Project Settings → Database:

  ```bash
  pg_dump "postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres" --no-owner -f manifestly-$(date +%F).sql
  ```

  Keep it somewhere private (an encrypted drive or private cloud folder). It contains customer data.
- **Photos and recordings** live in Storage (bucket `user-media`), which is not inside the database
  dump. Supabase stores them redundantly. For your own copy, use the S3-compatible access in
  Storage → Settings with any S3 tool (e.g. `rclone`).

## Launch checklist

- [ ] Paid Apps agreement and banking (Apple), payments profile (Google)
- [ ] Own bundle id / package in `app.json`
- [ ] Supabase project on Pro, SQL migration run, functions deployed, providers configured
- [ ] Products created in both stores, RevenueCat entitlement `pro` plus offering `default`, webhook test received
- [ ] EAS production env vars set; privacy policy and terms URLs live
- [ ] TestFlight / internal test: sign-in (Apple, Google, email), trial purchase, restore purchases, cloud backup and restore on a second phone, delete account
- [ ] App Privacy / Data safety forms filled in
- [ ] Google closed test with 12 testers for 14 days (new personal accounts)
- [ ] Submit for review

## Small APK for testers

A plain `assembleRelease` builds native code for four CPU types (arm64, armv7, x86, x86_64), which makes the APK about 300 MB. Almost every phone today is arm64, so build just that one for sharing:

```bash
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

`useLegacyPackaging` (set through `expo-build-properties` in `app.json`) also stores native libraries compressed, which shrinks the download a lot. Run `npx expo prebuild -p android --clean` after pulling so the setting reaches the `android` folder. Play Store builds (`.aab`) are split per device by Google automatically, so this only matters for APKs you share by hand.
