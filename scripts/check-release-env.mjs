// Runs on EAS before every build (package.json "eas-build-pre-install").
// For `staging` and `production` it lists the store keys that are missing. Missing Supabase
// keys stop the build (no guest mode: nobody could sign in). Missing purchase keys only warn,
// because the very first Play upload (to claim the package name) may be made before
// RevenueCat and Supabase are set up (legal links and support email have built-in defaults); such a build simply says purchases are unavailable.
const profile = process.env.EAS_BUILD_PROFILE;
if (profile !== 'production' && profile !== 'staging') process.exit(0);

const groups = {
  'Purchases (RevenueCat)': ['EXPO_PUBLIC_REVENUECAT_ANDROID_KEY', 'EXPO_PUBLIC_REVENUECAT_IOS_KEY'],
  'Sign-in, cloud backup, analytics (Supabase)': ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'],
};
const platform = process.env.EAS_BUILD_PLATFORM;
const missing = [];
for (const [area, names] of Object.entries(groups)) {
  for (const name of names) {
    if (platform === 'android' && name.endsWith('_IOS_KEY')) continue;
    if (platform === 'ios' && name.endsWith('_ANDROID_KEY')) continue;
    if (!process.env[name]?.trim()) missing.push(`${area}: ${name}`);
  }
}
// There is no guest mode, so a build without Supabase could not be used at all: stop it here.
const noSignIn = missing.filter((m) => m.includes('SUPABASE'));
if (noSignIn.length > 0) {
  console.error(`\n❌ Release check (${profile}): sign-in needs these values (expo.dev -> Environment variables):`);
  for (const m of noSignIn) console.error(`   - ${m}`);
  console.error('   Without them nobody could sign in, and the app has no guest mode. Build stopped.\n');
  process.exit(1);
}
if (missing.length === 0) {
  console.log('Release check: all store keys are set.');
} else {
  console.warn(`\n⚠️  Release check (${profile}): these values are missing (see docs/PRODUCTION.md, part 5):`);
  for (const m of missing) console.warn(`   - ${m}`);
  console.warn('   This build will run, but those features stay off (purchases say "not available").\n');
}
