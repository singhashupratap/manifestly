# Manifest — Product review & roadmap to a 4.8★ global app

_Last reviewed: December 2026_

## 1. Where the app stands

Manifest already covers the full "See it · Say it · Feel it" loop, more completely than most
competitors:

| Area | Today |
|---|---|
| Say it | Daily affirmation feed, 9 languages (incl. Hindi, Bengali, Tamil, Telugu), own affirmations, chant counter with targets and celebrations |
| Hear it | Own-voice recordings, 16 music & nature beds, guided meditations, sleep timer |
| See it | Vision boards with words on photos, Mind Movie |
| Feel it | Gratitude, journal with calendar and insights |
| Habit | 3-step daily ritual, streak, reminders at any minute (11:11 defaults) |
| Look | Theme Studio, motion themes, own-photo backgrounds, theme across the app |
| Money | Free tier with previews, Pro trial, theme packs, country pricing |

**Strengths:** a generous free tier with "taste of Pro" previews (not hard walls); a deeply
personal app (your voice, your photos, your words); Indian languages, which few competitors offer.

## 2. What decides a 4.8★ rating

Store ratings are driven by **(a) who gets asked**, **(b) the moments that frustrate people**, and
**(c) whether problems get a private outlet**. The most common 1★ reasons in habit,
affirmation and meditation apps:

1. "I lost my 150-day streak because I missed one day." → **fixed: rest days**
2. "It crashed / white screen." → **fixed: friendly recovery screen**
3. "Paywall everywhere / asked to pay before I could try it." → mitigated: previews, 1 upsell per 3 days, no rating prompt after a paywall
4. "Notifications at the wrong time / can't set my time." → **fixed in #14: any minute**
5. "Asked me to rate it on day one." → **fixed: smart rating prompt (3+ active days)**
6. "No way to contact anyone." → **fixed: Send feedback with device info**

## 3. Shipped in this round

### ⭐ Smart rating prompt (`src/services/review.ts`)
- Uses the native App Store / Play in-app review sheet (`expo-store-review`).
- **Only at happy moments:** a completed daily ritual, a streak milestone, a chant target reached.
- **Only from real users:** at least 3 active days and 3+ days after install.
- **Never annoying:** at most once every 120 days and 3 times a year. Never within 10 minutes of a paywall, and never stacked on top of another sheet.
- **Policy-safe:** no "Do you like us?" pre-question that filters out unhappy users. That is review gating, which both stores forbid. Unhappy users get "Send feedback" instead.
- **Profile → Rate Manifest** for people who want to rate. Set `EXPO_PUBLIC_APP_STORE_ID` after launch so it opens the App Store review page directly.

### 🔥 Kinder streaks (`useProgressStore`)
- **Rest day:** missing one day doesn't break the streak, once a week, automatically. A sheet explains it ("Your streak is safe").
- **Milestones** at 3, 7, 14, 21, 30, 50, 100, 200 and 365 days get a celebration sheet with their own message.
- **Tap the flame** on Home for streak details: the last 7 days, longest streak, next milestone and rest-day status.

### 🛟 Crash safety net
- A root `ErrorBoundary` shows "Something went wrong · Try again · Tell us what happened" instead of a blank screen. It uses no fonts or stores, so it still renders when those fail.

### 💬 Feedback loop
- **Profile → Send feedback or an idea** opens an email with the app version and OS filled in.

## 4. Roadmap (prioritised)

**P0 — before launch**
1. **Store listing:** 6–8 screenshots with captions, a 15–30 s preview video, a keyword-rich subtitle, and localized listings (EN, HI, ES, PT, FR, DE, BN, TA, TE).
2. **Real legal URLs and support email** (`EXPO_PUBLIC_PRIVACY_URL`, `TERMS_URL`, `SUPPORT_EMAIL`). Both stores reject placeholders.
3. **Crash reporting** (e.g. Sentry) so problems are fixed before they turn into reviews.
4. **Reply to every review** in the first 3 months. Replies can turn a 2★ into a 5★.

**P1 — growth & retention (next 1–2 months)**
1. **Home-screen & lock-screen widget** with today's affirmation: the #1 requested feature in this category, and daily visibility.
2. **App UI translation** (menus and buttons, not only affirmations) for Hindi, Spanish and Portuguese first: the biggest non-English markets.
3. **"Streak at risk" evening nudge** (e.g. 8 PM) only when today's ritual isn't done.
4. **Weekly recap** every Sunday: affirmations read, minutes listened, best day. Shareable.
5. **Backup & sync** to an account (photos, recordings, journal). Losing data when changing phones is a top 1★ reason.

**P2 — delight & virality**
1. **Share cards** with the user's own photo and words (vision + affirmation) for Instagram Stories.
2. **Apple Watch / Wear OS** chant counter.
3. **Friends & accountability:** share a streak with one person.
4. **AI-personalised affirmations** from the user's goals and journal (Pro).
5. **Seasonal content:** New Year intentions, Diwali abundance, full-moon rituals.

## 5. Metrics to watch

| Metric | Target |
|---|---|
| Store rating | ≥ 4.8 with ≥ 70% of ratings from prompted users |
| Day-1 / Day-7 / Day-30 retention | 45% / 25% / 12% |
| Ritual completion (users who open the app that day) | ≥ 40% |
| Trial start rate (onboarding) | ≥ 8% |
| Trial → paid | ≥ 35% |
| Crash-free sessions | ≥ 99.8% |
