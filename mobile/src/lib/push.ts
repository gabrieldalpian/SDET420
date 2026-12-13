/** Remote push: permission, Expo token, opening the right screen. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { callCloud } from './cloud';

const CHANNEL = 'trip-alerts';
const TOKEN_KEY = 'tripsmart.pushToken';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true }),
  });
}

export type PushState = 'on' | 'off' | 'blocked' | 'unsupported' | 'no-project';
export const PUSH_TEXT: Record<PushState, string> = {
  on: 'This phone receives trip alerts.',
  off: 'Trip alerts are not turned on for this phone yet.',
  blocked: 'Notifications are blocked for TripSmart. Allow them in the phone settings.',
  unsupported: 'Remote alerts need a phone with a TripSmart development build.',
  'no-project': 'This build has no Expo project id. Run "npx eas-cli init" and build again.',
};

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Trip alerts', description: 'Reminders, weather, budget and invitations', importance: Notifications.AndroidImportance.HIGH,
  });
}

/**
 * Registers this phone with our server. With ask=false it never shows the permission dialog,
 * so it is safe to call at every start to keep the token current.
 */
export async function registerForPush(ask: boolean): Promise<PushState> {
  if (Platform.OS === 'web' || !Device.isDevice) return 'unsupported';
  await ensureChannel(); // Android 13+ needs a channel before it shows the dialog
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) {
    if (!ask) return permission.canAskAgain ? 'off' : 'blocked';
    permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) return 'blocked';
  }
  const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return 'no-project';
  const { data: expoToken } = await Notifications.getExpoPushTokenAsync({ projectId });
  await callCloud('registerDevice', { expoToken, platform: Platform.OS });
  await AsyncStorage.setItem(TOKEN_KEY, expoToken);
  return 'on';
}

/** On sign-out, so the next person on this phone does not get these alerts. */
export async function unregisterPush() {
  const expoToken = await AsyncStorage.getItem(TOKEN_KEY);
  if (!expoToken) return;
  await callCloud('unregisterDevice', { expoToken });
  await AsyncStorage.removeItem(TOKEN_KEY);
}

/** Only app paths are followed. */
export function routeFrom(response: Notifications.NotificationResponse | null | undefined): string | null {
  const route = response?.notification.request.content.data?.route;
  return typeof route === 'string' && /^\/[A-Za-z0-9/_-]*$/.test(route) && !route.startsWith('//') ? route : null;
}
