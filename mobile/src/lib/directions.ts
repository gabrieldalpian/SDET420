import { Linking, Platform } from 'react-native';

/** Opens the phone's own map app with a route to the place. */
export function openDirections({ latitude, longitude }: { latitude: number | null; longitude: number | null }) {
  if (latitude === null || longitude === null) return;
  const target = `${latitude},${longitude}`;
  Linking.openURL(Platform.OS === 'ios' ? `http://maps.apple.com/?daddr=${target}` : `https://www.google.com/maps/dir/?api=1&destination=${target}`).catch(() => {});
}
