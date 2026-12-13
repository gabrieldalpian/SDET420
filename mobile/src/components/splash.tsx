/** Shown while the saved session is checked. Screen 1 is app/index.tsx. */
import { ActivityIndicator, View } from 'react-native';

import { Button, Icon, T } from '@/components/ui';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme';

export function Splash() {
  const { status, retry } = useSession();
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.green, padding: 14 }}>
      <View style={{ flex: 1, borderWidth: 3, borderColor: '#FFFFFF', borderRadius: 28, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }}>
        <Icon name="sign-direction" size={74} color="#FFFFFF" />
        <T kind="display" tone="onGreen">TripSmart</T>
        {status === 'error' ? (
          <>
            <T tone="onGreen" center>We could not reach the server to open your account.</T>
            <Button kind="secondary" label="Try again" icon="refresh" onPress={retry} />
          </>
        ) : (
          <>
            <ActivityIndicator color="#FFFFFF" />
            <T kind="small" tone="onGreen">Opening your trips</T>
          </>
        )}
      </View>
    </View>
  );
}
