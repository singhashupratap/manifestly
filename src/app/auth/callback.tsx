import { Redirect } from 'expo-router';
import { useUserStore } from '@/store/useUserStore';

/**
 * OAuth redirect target (`manifest://auth/callback`). The code exchange happens inside the
 * in-app auth session; if the OS opens this deep link directly, route back into the app flow.
 */
export default function AuthCallback() {
  const status = useUserStore((s) => s.auth.status);
  return <Redirect href={status !== 'signedOut' ? '/' : { pathname: '/sign-in', params: { mode: 'login' } }} />;
}
