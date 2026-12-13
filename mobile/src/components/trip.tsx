/** Trip and place components in guide-sign style. */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { callCloud, useAction } from '@/lib/cloud';
import { place, WEATHER_ICONS } from '@/lib/catalog';
import { countdown, dayRange, distance, duration, plural, temp } from '@/lib/format';
import { usePrefs } from '@/lib/session';
import type { Attraction, DayWeather, Destination, Trip } from '@/lib/types';
import { radius, useTheme } from '@/theme';
import { Icon, IconButton, Photo, T } from './ui';

/** Highway sign: solid colour with a thin white line just inside the edge. */
export function SignPanel({ color = 'green', children, style }: { color?: 'green' | 'brown'; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[{ backgroundColor: c[color], borderRadius: radius.large, padding: 5 }, style]}>
      <View style={{ borderWidth: 2, borderColor: '#FFFFFF', borderRadius: radius.large - 5, paddingHorizontal: 16, paddingVertical: 14, gap: 8, flexGrow: 1 }}>{children}</View>
    </View>
  );
}
/** "Lisbon   12 days": city left, distance in time right. */
export function TripSign({ trip, onPress, children }: { trip: Trip; onPress?: () => void; children?: ReactNode }) {
  const left = countdown(trip);
  const sign = (
    <SignPanel>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T kind="display" tone="onGreen" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{trip.destination.name}</T>
          <T kind="strong" tone="onGreen" numberOfLines={1}>{trip.title === `${trip.destination.name} trip` ? trip.destination.country : trip.title}</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T kind="display" tone="onGreen">{left.value}</T>
          {left.unit ? <T kind="strong" tone="onGreen">{left.unit}</T> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <T kind="strong" tone="onGreen">{`${dayRange(trip.startDate, trip.endDate)}, ${plural(trip.days, 'day')}`}</T>
        {onPress ? <Icon name="arrow-right-thick" size={24} color="#FFFFFF" /> : null}
      </View>
      {children}
    </SignPanel>
  );
  if (!onPress) return sign;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${trip.title}, ${dayRange(trip.startDate, trip.endDate)}, ${left.value} ${left.unit}`} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>{sign}</Pressable>;
}

export function FavoriteButton({ kind, id, value, onChange }: { kind: 'destination' | 'attraction'; id: string; value: boolean; onChange: (v: boolean) => void }) {
  const { c } = useTheme();
  const { run } = useAction();
  const toggle = async () => {
    onChange(!value);
    const ok = await run('favorite', () => callCloud('toggleFavorite', { [`${kind}Id`]: id, favorite: !value }));
    if (!ok) onChange(value);
  };
  return <IconButton filled icon={value ? 'heart' : 'heart-outline'} color={value ? c.redText : c.ink} label={value ? 'Remove from favorites' : 'Save to favorites'} onPress={toggle} />;
}

export function DestinationCard({ destination, onFavorite, note, wide = true }: { destination: Destination; onFavorite?: (v: boolean) => void; note?: string; wide?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={wide ? undefined : { width: 220 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${destination.name}, ${destination.country}`} onPress={() => router.push(`/destination/${destination.id}`)}
        style={({ pressed }) => ({ backgroundColor: c.surface, borderRadius: radius.large, overflow: 'hidden', opacity: pressed ? 0.85 : 1 })}>
        <Photo uri={destination.imageUrl} style={{ height: wide ? 180 : 140 }} icon="city-variant-outline" />
        <View style={{ padding: 14, gap: 2 }}>
          <T kind="heading" numberOfLines={1}>{destination.name}</T>
          <T kind="small" tone="muted" numberOfLines={1}>{destination.country}</T>
          {note ? <T kind="label" tone="greenText" numberOfLines={1}>{note}</T> : null}
        </View>
      </Pressable>
      {onFavorite ? <View style={{ position: 'absolute', top: 10, right: 10 }}><FavoriteButton kind="destination" id={destination.id} value={!!destination.favorite} onChange={onFavorite} /></View> : null}
    </View>
  );
}

export function AttractionRow({ attraction: a, right, showCity }: { attraction: Attraction; right?: ReactNode; showCity?: boolean }) {
  const { units } = usePrefs();
  const kind = place(a.category);
  const facts = [kind.label, showCity ? a.city : a.distanceKm !== null ? distance(a.distanceKm, units) : null, duration(a.minutes), a.indoor ? 'indoor' : null].filter(Boolean).join(', ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${a.name}, ${facts}`} onPress={() => router.push(`/attraction/${a.id}`)}
        style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
        <Photo uri={a.imageUrl} icon={kind.icon} style={{ width: 64, height: 64, borderRadius: radius.small }} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T kind="strong" numberOfLines={2}>{a.name}</T>
          <T kind="small" tone="muted" numberOfLines={2}>{facts}</T>
          {a.matched?.length ? <T kind="small" tone="brownText" numberOfLines={1}>{`Matches ${a.matched.join(', ')}`}</T> : null}
        </View>
      </Pressable>
      {right}
    </View>
  );
}

export function WeatherLine({ weather }: { weather: DayWeather }) {
  const { units } = usePrefs();
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon name={WEATHER_ICONS[weather.icon] ?? 'weather-cloudy'} size={22} color={weather.wet ? c.yellowText : c.ink} />
      <T kind="small" style={{ flex: 1 }}>{`${weather.label}, ${temp(weather.minC, units)} to ${temp(weather.maxC, units)}${weather.rainChance >= 20 ? `, ${Math.round(weather.rainChance)}% rain` : ''}`}</T>
    </View>
  );
}
