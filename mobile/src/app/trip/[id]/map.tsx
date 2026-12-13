/** Screen 20. Map of the trip. */
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DayStrip } from '@/components/day-strip';
import { TripMap } from '@/components/map';
import { Async, Empty, Screen } from '@/components/screen';
import { Button, Card, Pictogram, T } from '@/components/ui';
import { place } from '@/lib/catalog';
import { useCloud } from '@/lib/cloud';
import { openDirections } from '@/lib/directions';
import { duration, longDay, plural } from '@/lib/format';
import type { Itinerary } from '@/lib/types';
import { useTheme } from '@/theme';

export default function MapScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const state = useCloud<Itinerary>('getItinerary', { tripId: id });
  const [date, setDate] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const days = state.data?.days;
  const stops = useMemo(() => (days ?? []).filter((d) => !date || d.date === date).flatMap((d) => d.activities.map((a, i) => ({ ...a, date: d.date, number: i + 1 }))).filter((a) => a.latitude !== null && a.longitude !== null), [days, date]);
  const points = useMemo(() => stops.map((a) => ({ id: a.id, latitude: a.latitude!, longitude: a.longitude!, label: date ? String(a.number) : String(Number(a.date.slice(8))), title: a.title, color: a.source === 'manual' ? '#00604A' : '#74451F' })), [stops, date]);
  const destination = state.data?.trip.destination;
  const center = useMemo(() => ({ latitude: destination?.latitude ?? 0, longitude: destination?.longitude ?? 0 }), [destination?.latitude, destination?.longitude]);
  const a = stops.find((x) => x.id === selected);
  return (
    <Screen title="Map" subtitle={state.data?.trip.title} scroll={false}>
      <Async state={state} loading="Opening the map">
        {(d) => (
          <View style={{ flex: 1, paddingBottom: bottom }}>
            <View style={{ paddingHorizontal: 20, paddingBottom: 12, gap: 8 }}>
              <DayStrip all days={d.days.map((x) => ({ date: x.date, wet: x.weather?.wet }))} value={date} onChange={(v) => { setDate(v); setSelected(null); }} />
              <T kind="small" tone="muted">{stops.length ? (date ? `${plural(stops.length, 'stop')}, numbered in order` : `${plural(stops.length, 'stop')}, labelled with the day of the month`) : 'No stops with a location on this day'}</T>
            </View>
            <View style={{ flex: 1, backgroundColor: c.sunken }}>
              {destination ? <TripMap points={points} center={center} line={!!date} dark={c.dark} selectedId={selected} onSelect={setSelected} /> : null}
            </View>
            {a ? (
              <View style={{ padding: 16 }}>
                <Card>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                    <Pictogram icon={place(a.category).icon} color="brown" />
                    <View style={{ flex: 1 }}><T kind="strong" numberOfLines={2}>{a.title}</T><T kind="small" tone="muted">{`${longDay(a.date)}, ${a.startTime}, ${duration(a.duration)}`}</T></View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Button style={{ flex: 1 }} icon="directions" label="Directions" onPress={() => openDirections(a)} />
                    {a.attractionId ? <Button style={{ flex: 1 }} kind="secondary" label="Details" onPress={() => router.push(`/attraction/${a.attractionId}`)} /> : null}
                  </View>
                </Card>
              </View>
            ) : !d.days.some((x) => x.activities.length) ? <View style={{ minHeight: 230 }}><Empty icon="map-marker-path" title="No stops yet" text="Plan your days to see them here." /></View> : null}
          </View>
        )}
      </Async>
    </Screen>
  );
}
