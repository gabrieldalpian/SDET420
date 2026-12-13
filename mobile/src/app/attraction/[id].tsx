/** Screen 11. Attraction details, with "add to trip". */
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TripMap } from '@/components/map';
import { ActionError, Async, DataNote, goBack, Screen } from '@/components/screen';
import { FavoriteButton } from '@/components/trip';
import { Card, Chips, IconButton, List, Notice, Photo, Row, Section, T } from '@/components/ui';
import { place } from '@/lib/catalog';
import { callCloud, useAction, useCloud } from '@/lib/cloud';
import { addDays, capital, dayRange, distance, duration, longDay } from '@/lib/format';
import { usePrefs } from '@/lib/session';
import type { Activity, Attraction, Destination, Trip } from '@/lib/types';
import { radius, useTheme } from '@/theme';

interface Data { attraction: Attraction; destination: Destination; favorite: boolean; osmUrl: string | null; articleError: string | null; article: { summary: string; imageUrl: string; url: string; description: string; fetchedAt: string; stale: boolean } | null }

/** Choose a trip to the same city, then a day. The server finds a free time. */
function AddToTrip({ attraction }: { attraction: Attraction }) {
  const trips = useCloud<{ upcoming: Trip[] }>('listTrips');
  const { busy, error, run } = useAction();
  const [tripId, setTripId] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const options = (trips.data?.upcoming ?? []).filter((t) => t.destination.id === attraction.destinationId && t.role !== 'viewer');
  const trip = options.find((t) => t.id === tripId) ?? (options.length === 1 ? options[0] : undefined);
  const days = trip ? Array.from({ length: trip.days }, (_, i) => addDays(trip.startDate, i)) : [];
  if (!trips.data) return null;
  if (!options.length) return <T tone="muted">Plan a trip to this city to add this sight to a day.</T>;
  const add = (date: string) => run(date, async () => {
    const { activity } = await callCloud<{ activity: Activity }>('saveActivity', { tripId: trip!.id, date, attractionId: attraction.id });
    setDone(`Added on ${longDay(date)} at ${activity.startTime}.`);
  });
  return (
    <View style={{ gap: 12 }}>
      {options.length > 1 ? <Chips label="Trip" options={options.map((t) => ({ value: t.id, label: `${t.title}, ${dayRange(t.startDate, t.endDate)}` }))} selected={trip ? [trip.id] : []} onToggle={setTripId} /> : null}
      {done && trip ? <Notice action={{ label: 'See plan', onPress: () => router.push(`/trip/${trip.id}/itinerary`) }}>{done}</Notice>
        : trip ? <Chips label={`Day in ${trip.title}`} options={days.map((d) => ({ value: d, label: longDay(d) }))} selected={busy ? [busy] : []} onToggle={add} /> : null}
      <ActionError error={error} />
    </View>
  );
}

export default function AttractionDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { c } = useTheme();
  const { units } = usePrefs();
  const state = useCloud<Data>('getAttraction', { attractionId: id });
  const d = state.data;
  const a = d?.attraction;
  const points = useMemo(() => (a ? [{ id: a.id, latitude: a.latitude, longitude: a.longitude, label: '★', title: a.name, color: '#74451F' }] : []), [a]);
  const center = useMemo(() => (a ? { latitude: a.latitude, longitude: a.longitude } : { latitude: 0, longitude: 0 }), [a]);
  return (
    <Screen state={state} hero={d && a ? (
      <View>
        <Photo uri={d.article?.imageUrl || a.imageUrl} icon={place(a.category).icon} style={{ height: 280 }} label={`Photo of ${a.name}`} />
        <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
          <IconButton filled icon="arrow-left" label="Back" onPress={goBack} />
          <FavoriteButton kind="attraction" id={a.id} value={d.favorite} onChange={(favorite) => state.setData({ ...d, favorite })} />
        </View>
      </View>
    ) : <View style={{ paddingTop: insets.top + 8, paddingLeft: 12 }}><IconButton icon="arrow-left" label="Back" onPress={goBack} /></View>}>
      <Async state={state} loading="Loading this sight">
        {({ attraction, article, destination, osmUrl, articleError }) => (
          <>
            <View style={{ gap: 4 }}>
              <T kind="title" accessibilityRole="header">{attraction.name}</T>
              <T tone="muted">{[place(attraction.category).label, destination.name, attraction.indoor ? 'indoor' : 'outdoor'].join(', ')}</T>
            </View>
            <T>{article?.summary || (attraction.summary ? capital(attraction.summary) : 'There is no description for this place yet.')}</T>
            {articleError ? <Notice tone="yellow">{articleError}</Notice> : null}
            <Section title="Add to a trip"><Card><AddToTrip attraction={attraction} /></Card></Section>
            <Section title="Location">
              <View style={{ height: 220, borderRadius: radius.large, overflow: 'hidden', backgroundColor: c.sunken }}><TripMap points={points} center={center} dark={c.dark} /></View>
              <List>
                <Row icon="map-marker" iconColor="brown" title={attraction.address || destination.name} subtitle={attraction.distanceKm !== null ? `${distance(attraction.distanceKm, units)} from the centre` : undefined} />
                <Row icon="timer-outline" title={`About ${duration(attraction.minutes)}`} subtitle="Typical visit" />
                {attraction.openingHours ? <Row icon="clock-outline" title="Opening hours" subtitle={attraction.openingHours.replace(/;\s*/g, '\n')} /> : null}
                {attraction.website ? <Row icon="web" title="Website" subtitle={attraction.website.replace(/^https?:\/\/(www\.)?/, '')} onPress={() => { if (/^https?:\/\//.test(attraction.website)) WebBrowser.openBrowserAsync(attraction.website); }} /> : null}
                {article ? <Row icon="wikipedia" title="Wikipedia article" onPress={() => WebBrowser.openBrowserAsync(article.url)} /> : null}
                {osmUrl ? <Row icon="map-outline" title="OpenStreetMap" onPress={() => WebBrowser.openBrowserAsync(osmUrl)} /> : null}
              </List>
            </Section>
            <DataNote source="Text and photo: Wikipedia, CC BY-SA. Place: © OpenStreetMap contributors" at={article?.fetchedAt} stale={article?.stale} />
          </>
        )}
      </Async>
    </Screen>
  );
}
