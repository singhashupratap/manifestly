// Runs on EAS before every build (package.json "eas-build-pre-install").
// For the `production` profile it lists the store keys that are missing, so a build that
// cannot sell, sign in or back up is obvious in the build log. It warns instead of failing,
// because the very first Play upload (to claim the package name) may be made before
// RevenueCat and Supabase are set up; such a build simply says purchases are unavailable.
const profile = process.env.EAS_BUILD_PROFILE;
if (profile !== 'production') process.exit(0);

const groups = {
  'Purchases (RevenueCat)': ['EXPO_PUBLIC_REVENUECAT_ANDROID_KEY', 'EXPO_PUBLIC_REVENUECAT_IOS_KEY'],
  'Sign-in, cloud backup, analytics (Supabase)': ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY'],
  'Legal links and support': ['EXPO_PUBLIC_PRIVACY_URL', 'EXPO_PUBLIC_TERMS_URL', 'EXPO_PUBLIC_SUPPORT_EMAIL'],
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
if (missing.length === 0) {
  console.log('Release check: all store keys are set.');
} else {
  console.warn('\n⚠️  Release check: these production values are missing (see docs/PRODUCTION.md, part 5):');
  for (const m of missing) console.warn(`   - ${m}`);
  console.warn('   This build will run, but those features stay off (purchases show "not available").\n');
}
