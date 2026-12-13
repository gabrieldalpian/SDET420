/** Screen 17. Itinerary: one day as a route with stops. */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { DayStrip, firstDay } from '@/components/day-strip';
import { Async, DataNote, Empty, Screen } from '@/components/screen';
import { WeatherLine } from '@/components/trip';
import { Button, Icon, IconButton, Notice, Photo, T } from '@/components/ui';
import { place } from '@/lib/catalog';
import { useCloud } from '@/lib/cloud';
import { openDirections } from '@/lib/directions';
import { distance, duration, endTime, longDay, plural } from '@/lib/format';
import { usePrefs } from '@/lib/session';
import type { Activity, Itinerary } from '@/lib/types';
import { radius, useTheme } from '@/theme';

function Stop({ activity: a, last, next }: { activity: Activity; last: boolean; next?: Activity }) {
  const { c } = useTheme();
  const kind = place(a.category);
  const lunch = next && minutes(next.startTime) - minutes(a.startTime) - a.duration >= 60;
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ width: 52, paddingTop: 2 }}><T kind="strong">{a.startTime}</T><T kind="small" tone="muted">{endTime(a.startTime, a.duration)}</T></View>
      <View style={{ alignItems: 'center', width: 18 }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 4, borderColor: c.brown, backgroundColor: c.surface, marginTop: 4 }} />
        {!last ? <View style={{ flex: 1, width: 4, backgroundColor: c.brown }} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0, paddingBottom: last ? 0 : 20, gap: 8 }}>
        <Pressable disabled={!a.attractionId} accessibilityRole={a.attractionId ? 'button' : undefined} onPress={() => router.push(`/attraction/${a.attractionId}`)} style={{ backgroundColor: c.surface, borderRadius: radius.medium, overflow: 'hidden', flexDirection: 'row' }}>
          <Photo uri={a.imageUrl} icon={kind.icon} style={{ width: 84, minHeight: 84 }} />
          <View style={{ flex: 1, padding: 12, gap: 2 }}>
            <T kind="strong" numberOfLines={2}>{a.title}</T>
            <T kind="small" tone="muted">{`${kind.label}, ${duration(a.duration)}${a.indoor ? ', indoor' : ''}`}</T>
            {a.notes ? <T kind="small" numberOfLines={3}>{a.notes}</T> : null}
          </View>
          {a.latitude !== null ? <View style={{ justifyContent: 'center' }}><IconButton icon="directions" label={`Directions to ${a.title}`} color={c.greenText} onPress={() => openDirections(a)} /></View> : null}
        </Pressable>
        {lunch ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="silverware-fork-knife" size={15} color={c.muted} /><T kind="small" tone="muted">Free time for a meal</T></View> : null}
      </View>
    </View>
  );
}
const minutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3);

export default function ItineraryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { units } = usePrefs();
  const state = useCloud<Itinerary>('getItinerary', { tripId: id });
  const [chosen, setChosen] = useState<string | null>(null);
  const d = state.data;
  const canEdit = !!d && d.trip.role !== 'viewer';
  const planned = !!d && d.days.some((x) => x.activities.length);
  const selected = d ? (d.days.find((x) => x.date === chosen) ?? d.days.find((x) => x.date === firstDay(d.trip)) ?? d.days[0]) : null;
  return (
    <Screen title="Itinerary" subtitle={d?.trip.title} state={state} right={planned ? <IconButton icon="map" label="Map" onPress={() => router.push(`/trip/${id}/map`)} /> : undefined}
      footer={canEdit && planned && selected ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button style={{ flex: 1 }} icon="pencil" label="Edit day" onPress={() => router.push({ pathname: '/trip/[id]/edit-itinerary', params: { id, date: selected.date } })} />
          <Button style={{ flex: 1 }} kind="secondary" icon="refresh" label="Plan again" onPress={() => router.push(`/trip/${id}/generate`)} />
        </View>
      ) : undefined}>
      <Async state={state} loading="Opening the plan">
        {(data) => !planned || !selected ? (
          <Empty icon="map-marker-path" title="No plan yet" text={canEdit ? 'Tell us your pace and interests. You can change everything afterwards.' : 'The trip owner has not planned the days yet.'} action={canEdit ? { label: 'Plan my days', onPress: () => router.push(`/trip/${id}/generate`) } : undefined} />
        ) : (
          <>
            <DayStrip days={data.days.map((x) => ({ date: x.date, wet: x.weather?.wet }))} value={selected.date} onChange={setChosen} />
            <View style={{ gap: 6 }}>
              <T kind="title" accessibilityRole="header">{longDay(selected.date)}</T>
              <T kind="small" tone="muted">{`${plural(selected.activities.length, 'stop')}${selected.distanceKm ? `, ${distance(selected.distanceKm, units)} between them` : ''}`}</T>
              {selected.weather ? <WeatherLine weather={selected.weather} /> : <T kind="small" tone="muted">{data.weatherAvailable ? 'The forecast for this day is not out yet.' : 'The forecast is not available right now.'}</T>}
            </View>
            {selected.weather?.wet && selected.activities.some((a) => a.indoor) ? <Notice tone="yellow" icon="umbrella">Wet day. Indoor stops were preferred where possible.</Notice> : null}
            {selected.holidays.map((h) => <Notice key={h} tone="yellow" icon="calendar-star">{`${h}: check opening hours.`}</Notice>)}
            {selected.activities.length ? <View>{selected.activities.map((a, i) => <Stop key={a.id} activity={a} next={selected.activities[i + 1]} last={i === selected.activities.length - 1} />)}</View>
              : <Empty icon="sleep" title="A free day" text={canEdit ? 'Nothing is planned. Enjoy it, or add an activity.' : 'Nothing is planned for this day.'} action={canEdit ? { label: 'Add activity', onPress: () => router.push({ pathname: '/trip/[id]/edit-itinerary', params: { id, date: selected.date, add: '1' } }) } : undefined} />}
            <DataNote source="Weather: Open-Meteo.com. Places: © OpenStreetMap contributors, Wikipedia" at={data.weatherFetchedAt} />
          </>
        )}
      </Async>
    </Screen>
  );
}
