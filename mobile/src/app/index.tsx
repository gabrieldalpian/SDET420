/** Screen 1. Splash: checks the saved session, then goes to the right place. */
import { router } from 'expo-router';
import { useEffect } from 'react';

import { Splash } from '@/components/splash';
import { useSession } from '@/lib/session';

export default function Index() {
  const { status, onboarded } = useSession();
  const target = status === 'signedIn' ? '/home' : status === 'signedOut' ? (onboarded ? '/login' : '/onboarding') : null;
  // A plain effect on purpose. <Redirect> waits for a focus event, and none comes when signing in or out
  // swaps the guarded screens, which left this screen blank.
  useEffect(() => {
    if (!target) return;
    const timer = setTimeout(() => router.replace(target), 0);
    return () => clearTimeout(timer);
  }, [target]);
  return <Splash />;
}
