# Manifestly — Free vs Pro

All limits come from `src/features/gating.ts` (`FREE_LIMITS`, `COMPARISON_ROWS`).
The 7-day free trial unlocks everything Pro has.

## Feature list

| Feature | Free | Pro (and 7-day trial) |
|---|---|---|
| Daily affirmations | 10 per day | Unlimited |
| Affirmation categories | 1 (Everyday) | All 8 (Wealth, Career, Love, Health, Confidence…) |
| Your own affirmations | 1 (your onboarding wish uses it) | Unlimited |
| Affirmation languages | ✓ | ✓ |
| Chant counter | Up to 10 per round (then "Chant a full 108 with Pro") | 21 · 51 · 100 · 108 · any number |
| Daily reminders | 1 per day | Unlimited, custom schedule |
| Background themes | 5 free | All premium + motion themes |
| Your own photo as background | — | ✓ |
| Own-voice recordings | Up to 3 | Unlimited |
| Repeat a recording | Up to 10× (presets or your own number) | 11× · 21× · 33× · 108× · any number up to 999 |
| Music & sound library | 2 sounds (20s previews of the rest) | All 16 tracks |
| Sleep timer (loop your voice) | — | ✓ |
| Guided meditations | 3 starters + 60s previews | All 12, pick the music |
| Loop a meditation | — | ✓ (perfect for sleep) |
| Offline downloads | — | ✓ |
| Vision boards | 1 board, 2 photos | Unlimited boards and photos |
| Wishes 🌠 vision category (car, land, a special person…) | — | ✓ |
| 1-Tap Mind Movie | — | ✓ |
| Journal | Last 7 days visible | Full history + streak insights |
| Cloud backup and restore | ✓ (when signed in) | ✓ |

Nothing a free user made is ever deleted when a trial ends. Anything over the free
limit is only hidden or locked, and it comes back on upgrade.

## Why people go Pro (the benefits we sell)

1. **Their own wish, every day.** The wish they write at sign-up goes on a Wishes
   vision board, plays in a Mind Movie, and can be heard in their own voice.
2. **Hear it as you fall asleep.** Unlimited own-voice recordings with music and a
   sleep timer.
3. **No daily cap.** Unlimited affirmations in every category, for every goal.
4. **The whole calm library.** All meditations and all 16 sounds, offline too.
5. **Make it beautiful.** Every premium theme and their own photos as backgrounds.

## Conversion flow (sign-up → trial)

1. **Welcome**
2. **Name:** every affirmation is personalised with it.
3. **Goals:** the trial screen lists them back ("Unlimited affirmations for Wealth, Love").
4. **Make a wish 🌠:** they write one wish or tap an idea.
   - It is saved as their first affirmation, so they get real value even on Free.
   - The words are never sent to analytics. Only how it was picked (typed, idea or skipped) is sent.
5. **Reminders → Theme → Sign in**
6. **Trial screen:**
   - Headline: "Asha, your wish is ready to manifest", with their wish shown on a gold card.
   - Pro perks, written around their wish and goals.
   - Trial timeline: today → Day 5 reminder → Day 7.
   - Yearly plan pre-selected, with the "Save X%" badge.
   - A short Free vs Pro table.
   - The button is labelled "Start My 7-Day Free Trial", with "✓ No payment today · ✓ Cancel anytime" under it.
   - "Continue with Limited Free Version" stays visible at the top, as store rules require.
7. **Inside the app:** every locked feature opens the paywall with its own message. Examples:
   - The Wishes tab carries a PRO badge.
   - The 3rd photo on a board hits the free limit.
   - The 11th affirmation of the day hits the daily cap.

8. **Where free users meet Pro, every day:**
   - **Home:** a gold 👑 Pro button sits next to the streak.
   - **Profile → "Your free plan":** usage bars for own affirmations, recordings, photos and reminders. A full bar turns gold and says "Pro is unlimited", next to a "Try Pro free for 7 days" button.
   - **Locked items:** each has a crown or PRO badge, and tapping it opens a paywall written for that feature.

## First-time tour (FTU)

The first time someone opens Home, Audio and Vision, a short tour dims the screen, rings one
button at a time and explains it. Each card has "Next" and "Skip".

- **Home (8 tips):**
  - welcome
  - daily ritual
  - streak
  - swipe for the next affirmation
  - My Mix and language
  - the action buttons: Theme / Write / Save / Chant / Share
  - the tab bar
  - for free users, the Pro button
- **Audio (3 tips):**
  - My Voice vs Guided Meditations
  - the record button and script shuffle
  - background music
- **Vision (4 tips):**
  - Mind Movie
  - Add photos
  - category tabs, including Wishes
  - Journal

Each tour shows once. Profile → **Replay app tour** shows them again. The code is in
`src/components/tour/CoachTour.tsx`; seen tours are saved in `useTourStore`.

### Store rules we keep

- **No fake claims.** No made-up reviews, user counts or "only today" timers.
- **Required wording.** The full price and auto-renew terms are shown under the button.
- **Free path stays open.** The free version is always one tap away.
