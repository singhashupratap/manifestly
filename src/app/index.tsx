import { Redirect } from 'expo-router';
import { useUserStore } from '@/store/useUserStore';

/**
 * Launch router:
 *  new user                       → Welcome → Onboarding → Sign up → Trial offer → Home
 *  signed out after onboarding    → Sign in
 *  signed in / guest, offer unseen → Trial offer
 *  otherwise                      → Home (/home)
 */
export default function Index() {
  const status = useUserStore((s) => s.auth.status);
  const { completed, trialOfferSeen } = useUserStore((s) => s.onboarding);

  if (status === 'signedOut') {
    return <Redirect href={completed ? { pathname: '/sign-in', params: { mode: 'login' } } : '/welcome'} />;
  }
  if (!trialOfferSeen) return <Redirect href="/paywall/trial" />;
  return <Redirect href="/home" />;
}
