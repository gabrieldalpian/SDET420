/** Screen 15. Trip details. */
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Async, DataNote, Screen } from '@/components/screen';
import { TripSign } from '@/components/trip';
import { Button, Icon, IconButton, List, Notice, Pictogram, Row, Section, T, type SignColor } from '@/components/ui';
import { place, WEATHER_ICONS, type IconName } from '@/lib/catalog';
import { useCloud } from '@/lib/cloud';
import { duration, longDay, money, plural, shortDay, temp, weekday } from '@/lib/format';
import { usePrefs } from '@/lib/session';
import type { ForecastDay, TripSummary } from '@/lib/types';
import { radius, useTheme } from '@/theme';

function Tile({ icon, color, title, text, href }: { icon: IconName; color: SignColor; title: string; text: string; href: string }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${text}`} onPress={() => router.push(href as never)}
      style={({ pressed }) => ({ flexGrow: 1, flexBasis: '46%', backgroundColor: c.surface, borderRadius: radius.large, padding: 14, gap: 10, opacity: pressed ? 0.7 : 1 })}>
      <Pictogram icon={icon} color={color} />
      <View><T kind="strong">{title}</T><T kind="small" tone="muted" numberOfLines={2}>{text}</T></View>
    </Pressable>
  );
}
function weatherText(days: ForecastDay[], summary: TripSummary, units: 'metric' | 'imperial') {
  if (!summary.weather.available) return 'Not available now';
  if (!days.length) return summary.trip.status === 'past' ? 'Trip is over' : 'Forecast opens 16 days before';
  const wet = days.filter((d) => d.wet).length;
  return `${temp(Math.min(...days.map((d) => d.minC)), units)} to ${temp(Math.max(...days.map((d) => d.maxC)), units)}, ${wet ? plural(wet, 'wet day') : 'dry'}`;
}

export default function TripDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { units } = usePrefs();
  const state = useCloud<TripSummary>('getTripSummary', { tripId: id });
  const trip = state.data?.trip;
  return (
    <Screen title={trip?.title ?? 'Trip'} state={state} right={trip?.role === 'owner' ? <IconButton icon="pencil" label="Edit trip" onPress={() => router.push(`/trip/${id}/edit`)} /> : undefined}>
      <Async state={state} loading="Opening the trip">
        {(d) => {
          const { trip: t, stats, focus, weather, holidays } = d;
          const left = t.budget - t.spent;
          const path = `/trip/${t.id}`;
          const canEdit = t.role !== 'viewer';
          return (
            <>
              <TripSign trip={t} />
              {stats.activities === 0 && canEdit ? <Button icon="map-marker-path" label="Plan my days" onPress={() => router.push(`${path}/generate`)} /> : null}
              {stats.budgetPercent !== null && stats.budgetPercent >= 80 ? <Notice tone={left < 0 ? 'red' : 'yellow'} action={{ label: 'Open', onPress: () => router.push(`${path}/budget`) }}>{left < 0 ? `Over budget by ${money(-left, t.currency)}.` : `${stats.budgetPercent}% of the budget is used.`}</Notice> : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                <Tile icon="map-marker-path" color="brown" title="Itinerary" text={stats.activities ? `${plural(stats.activities, 'stop')} in ${plural(t.days, 'day')}` : 'Nothing planned yet'} href={`${path}/itinerary`} />
                <Tile icon="map" color="brown" title="Map" text="All stops by day" href={`${path}/map`} />
                <Tile icon="cash" color="green" title="Budget" text={t.budget ? (left >= 0 ? `${money(left, t.currency, { short: true })} left` : 'Over budget') : `${money(t.spent, t.currency, { short: true })} spent`} href={`${path}/budget`} />
                <Tile icon={WEATHER_ICONS[weather.days[0]?.icon] ?? 'weather-partly-cloudy'} color={weather.days.some((x) => x.wet) ? 'yellow' : 'green'} title="Weather" text={weatherText(weather.days, d, units)} href={`${path}/weather`} />
                <Tile icon="bag-checked" color="green" title="Packing" text={stats.packing ? `${stats.packed} of ${stats.packing} packed` : 'No list yet'} href={`${path}/packing`} />
                <Tile icon="account-group" color="green" title="Companions" text={stats.members > 1 ? plural(stats.members, 'traveller') : stats.pending ? `${plural(stats.pending, 'invitation')} open` : 'Just you'} href={`${path}/companions`} />
              </View>
              {focus.activities.length ? (
                <Section title={t.status === 'active' ? 'Today' : `First day, ${longDay(focus.date)}`} action={{ label: 'Full plan', onPress: () => router.push(`${path}/itinerary`) }}>
                  <List>{focus.activities.map((a) => <Row key={a.id} icon={place(a.category).icon} iconColor="brown" title={a.title} subtitle={`${a.startTime}, ${duration(a.duration)}`} right={null} />)}</List>
                </Section>
              ) : null}
              {weather.days.length ? (
                <Section title="Forecast">
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {weather.days.slice(0, 7).map((x) => (
                      <View key={x.date} accessibilityLabel={`${longDay(x.date)}: ${x.label}, ${temp(x.minC, units)} to ${temp(x.maxC, units)}`} style={{ alignItems: 'center', minWidth: 62, gap: 2 }}>
                        <T kind="small" tone="muted">{weekday(x.date)}</T><Icon name={WEATHER_ICONS[x.icon] ?? 'weather-cloudy'} size={26} /><T kind="label">{temp(x.maxC, units)}</T><T kind="small" tone="muted">{temp(x.minC, units)}</T>
                      </View>
                    ))}
                  </View>
                  <DataNote source="Weather: Open-Meteo.com" at={weather.fetchedAt} stale={weather.stale} />
                </Section>
              ) : null}
              {holidays.length ? <Section title="Public holidays during the trip"><List>{holidays.map((h) => <Row key={h.date + h.name} icon="calendar-star" iconColor="yellow" title={h.name} subtitle={`${shortDay(h.date)}. Shops and museums may be closed.`} />)}</List></Section> : null}
              {t.notes ? <Section title="Notes"><T selectable>{t.notes}</T></Section> : null}
              <Button kind="quiet" icon="information-outline" label={`About ${t.destination.name}`} onPress={() => router.push(`/destination/${t.destination.id}`)} />
            </>
          );
        }}
      </Async>
    </Screen>
  );
}
