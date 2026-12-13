import { Overpass_400Regular, Overpass_600SemiBold, Overpass_700Bold, Overpass_800ExtraBold, useFonts } from '@expo-google-fonts/overpass';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Splash } from '@/components/splash';
import { routeFrom } from '@/lib/push';
import { SessionProvider, useSession } from '@/lib/session';
import { ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Opens the screen named in a tapped notification, also when the tap started the app. */
function PushRouter() {
  const { status } = useSession();
  useEffect(() => {
    if (Platform.OS === 'web' || status !== 'signedIn') return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const route = routeFrom(response);
      if (!route) return;
      Notifications.clearLastNotificationResponse();
      // Let the signed-in navigator mount first on a cold start.
      setTimeout(() => router.push(route as never), 0);
    };
    open(Notifications.getLastNotificationResponse());
    const listener = Notifications.addNotificationResponseReceivedListener(open);
    return () => listener.remove();
  }, [status]);
  return null;
}

function Navigator() {
  const { status } = useSession();
  const { c } = useTheme();
  const signedIn = status === 'signedIn';
  // Mount the screens only when we know who is here. Otherwise a link like tripsmart://trip/x is refused and lost.
  if (status === 'loading' || status === 'error') return <><StatusBar style="light" /><Splash /></>;
  return (
    <>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <PushRouter />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
          <Stack.Screen name="(auth)/login" />
          <Stack.Screen name="(auth)/register" />
          <Stack.Screen name="(auth)/forgot-password" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="search" />
          <Stack.Screen name="favorites" />
          <Stack.Screen name="currency" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="destination/[id]/index" />
          <Stack.Screen name="destination/[id]/attractions" />
          <Stack.Screen name="destination/[id]/weather" />
          <Stack.Screen name="attraction/[id]" />
          <Stack.Screen name="trip/new" />
          <Stack.Screen name="trip/[id]/index" />
          <Stack.Screen name="trip/[id]/edit" />
          <Stack.Screen name="trip/[id]/itinerary" />
          <Stack.Screen name="trip/[id]/generate" />
          <Stack.Screen name="trip/[id]/edit-itinerary" />
          <Stack.Screen name="trip/[id]/map" options={{ gestureEnabled: false }} />
          <Stack.Screen name="trip/[id]/weather" />
          <Stack.Screen name="trip/[id]/budget" />
          <Stack.Screen name="trip/[id]/expense" />
          <Stack.Screen name="trip/[id]/expenses" />
          <Stack.Screen name="trip/[id]/packing" />
          <Stack.Screen name="trip/[id]/companions" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({ Overpass_400Regular, Overpass_600SemiBold, Overpass_700Bold, Overpass_800ExtraBold });
  useEffect(() => { if (loaded || error) SplashScreen.hideAsync().catch(() => {}); }, [loaded, error]);
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SessionProvider><Navigator /></SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
