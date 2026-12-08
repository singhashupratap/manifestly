import { Redirect } from 'expo-router';
import { useUserStore } from '@/store/useUserStore';

/**
 * Launch router:
 *  new user                       → Welcome → Onboarding → Sign up → Trial offer → Home
 *  signed out after onboarding    → Sign in
 *  guest from an older version    → Sign up (an account is now required; local data is kept)
 *  signed in, offer unseen        → Trial offer
 *  otherwise                      → Home (/home)
 */
export default function Index() {
  const status = useUserStore((s) => s.auth.status);
  const { completed, trialOfferSeen } = useUserStore((s) => s.onboarding);

  if (status !== 'authenticated') {
    if (!completed) return <Redirect href="/welcome" />;
    return <Redirect href={{ pathname: '/sign-in', params: { mode: status === 'guest' ? 'signup' : 'login' } }} />;
  }
  if (!trialOfferSeen) return <Redirect href="/paywall/trial" />;
  return <Redirect href="/home" />;
}
