/** Screen 9. Destination details. */
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Async, DataNote, goBack, Screen } from '@/components/screen';
import { FavoriteButton } from '@/components/trip';
import { Button, IconButton, List, Photo, Row, Section, T } from '@/components/ui';
import { WEATHER_ICONS } from '@/lib/catalog';
import { useCloud } from '@/lib/cloud';
import { longDay, people, temp } from '@/lib/format';
import { usePrefs } from '@/lib/session';
import type { CurrentWeather, Destination, ForecastDay, Holiday } from '@/lib/types';

interface Data {
  destination: Destination; favorite: boolean;
  weather: { current?: CurrentWeather; today?: ForecastDay | null; fetchedAt?: string; stale?: boolean; error?: string };
  holidays: { days: Holiday[]; supported?: boolean; error?: string };
}

export default function DestinationDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { units } = usePrefs();
  const state = useCloud<Data>('getDestination', { destinationId: id });
  const d = state.data;
  return (
    <Screen
      state={state}
      hero={d ? (
        <View>
          <Photo uri={d.destination.imageUrl} icon="city-variant-outline" style={{ height: 300 }} label={`Photo of ${d.destination.name}`} />
          <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
            <IconButton filled icon="arrow-left" label="Back" onPress={goBack} />
            <FavoriteButton kind="destination" id={d.destination.id} value={d.favorite} onChange={(favorite) => state.setData({ ...d, favorite })} />
          </View>
        </View>
      ) : <View style={{ paddingTop: insets.top + 8, paddingLeft: 12 }}><IconButton icon="arrow-left" label="Back" onPress={goBack} /></View>}
      footer={d ? <Button icon="calendar-plus" label={`Plan a trip to ${d.destination.name}`} onPress={() => router.push({ pathname: '/trip/new', params: { destinationId: d.destination.id, name: d.destination.name, country: d.destination.country } })} /> : undefined}>
      <Async state={state} loading="Collecting city information">
        {({ destination, weather, holidays }) => (
          <>
            <View style={{ gap: 2 }}>
              <T kind="display" accessibilityRole="header">{destination.name}</T>
              <T tone="muted">{[destination.region !== destination.name ? destination.region : '', destination.country, destination.population ? `${people(destination.population)} people` : ''].filter(Boolean).join(', ')}</T>
            </View>
            <List>
              <Row icon="map-marker-star" iconColor="brown" title="Sights and attractions" subtitle="Sorted by your interests" onPress={() => router.push(`/destination/${destination.id}/attractions`)} />
              {weather.current ? (
                <Row icon={WEATHER_ICONS[weather.current.icon] ?? 'weather-cloudy'} title={`${temp(weather.current.tempC, units)} now, ${weather.current.label.toLowerCase()}`}
                  subtitle={weather.today ? `Today ${temp(weather.today.minC, units)} to ${temp(weather.today.maxC, units)}, ${Math.round(weather.today.rainChance)}% rain` : undefined} onPress={() => router.push(`/destination/${destination.id}/weather`)} />
              ) : <Row icon="weather-cloudy-alert" title="Weather not available" subtitle={weather.error} onPress={state.refresh} />}
            </List>
            {destination.summary ? (
              <Section title={`About ${destination.name}`}>
                <T>{destination.summary}</T>
                <Button kind="quiet" icon="open-in-new" label="Read more on Wikipedia" onPress={() => WebBrowser.openBrowserAsync(destination.wikiUrl)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
              </Section>
            ) : <T tone="muted">There is no description for this place yet.</T>}
            <Section title="Public holidays">
              {holidays.days.length ? <List>{holidays.days.slice(0, 6).map((h) => <Row key={h.date + h.name} icon="calendar-star" title={h.name} subtitle={`${longDay(h.date)}${h.localName !== h.name ? `, ${h.localName}` : ''}`} />)}</List>
                : <T tone="muted">{holidays.error ?? (holidays.supported === false ? `No holiday calendar is available for ${destination.country}.` : 'None in the next four months.')}</T>}
            </Section>
            <View>
              <DataNote source="Weather: Open-Meteo.com" at={weather.fetchedAt} stale={weather.stale} />
              <DataNote source="Text and photo: Wikipedia, CC BY-SA" at={destination.infoFetchedAt} />
              <DataNote source="Holidays: Nager.Date" />
            </View>
          </>
        )}
      </Async>
    </Screen>
  );
}
