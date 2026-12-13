/** Forecast used by the trip and the destination weather screens. */
import { View } from 'react-native';

import { WEATHER_ICONS } from '@/lib/catalog';
import { callCloud, useAction, type CloudState } from '@/lib/cloud';
import { dayRange, longDay, plural, temp, wind } from '@/lib/format';
import { usePrefs } from '@/lib/session';
import type { Adverse, CurrentWeather, Destination, ForecastDay, Trip } from '@/lib/types';
import { useTheme } from '@/theme';
import { ActionError, Async, DataNote, Screen } from './screen';
import { Button, Card, Icon, List, Notice, Section, T } from './ui';
import { useState } from 'react';

export interface WeatherData { destination: Destination; trip: Trip | null; current: CurrentWeather | null; days: ForecastDay[]; horizon: string | null; fetchedAt: string; stale: boolean }
interface Check { tomorrow: { date: string; inTrip: boolean; adverse: Adverse[]; sent: number }; days: { date: string; adverse: Adverse[] }[]; checkedDays: number }

function DayRow({ day, low, high }: { day: ForecastDay; low: number; high: number }) {
  const { c } = useTheme();
  const { units } = usePrefs();
  const span = Math.max(1, high - low);
  return (
    <View accessible accessibilityLabel={`${longDay(day.date)}: ${day.label}, ${temp(day.minC, units)} to ${temp(day.maxC, units)}, ${Math.round(day.rainChance)}% rain`} style={{ paddingVertical: 10, gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T kind="strong" style={{ width: 88 }} numberOfLines={1}>{longDay(day.date)}</T>
        <Icon name={WEATHER_ICONS[day.icon] ?? 'weather-cloudy'} size={24} color={day.wet ? c.yellowText : c.ink} />
        <T kind="small" tone={day.wet ? 'yellowText' : 'muted'} style={{ width: 40 }} center>{`${Math.round(day.rainChance)}%`}</T>
        <T kind="small" tone="muted" style={{ width: 32, textAlign: 'right' }}>{temp(day.minC, units)}</T>
        <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.sunken }}>
          <View style={{ position: 'absolute', left: `${((day.minC - low) / span) * 100}%`, right: `${((high - day.maxC) / span) * 100}%`, top: 0, bottom: 0, minWidth: 8, borderRadius: 4, backgroundColor: c.green }} />
        </View>
        <T kind="strong" style={{ width: 34, textAlign: 'right' }}>{temp(day.maxC, units)}</T>
      </View>
      {day.adverse.length ? <T kind="small" tone="yellowText">{day.adverse.map((a) => a.text).join('. ')}</T> : null}
    </View>
  );
}

export function WeatherView({ state, tripId }: { state: CloudState<WeatherData>; tripId?: string }) {
  const { units } = usePrefs();
  const { busy, error, run } = useAction();
  const [check, setCheck] = useState<Check | null>(null);
  return (
    <Screen title="Weather" subtitle={state.data?.destination.name} state={state}>
      <Async state={state} loading="Getting the forecast">
        {(d) => {
          const tripDays = d.days.filter((x) => x.inTrip);
          const others = d.days.filter((x) => !x.inTrip);
          const low = Math.min(...d.days.map((x) => x.minC));
          const high = Math.max(...d.days.map((x) => x.maxC));
          const rows = (list: ForecastDay[]) => <List>{list.map((x) => <DayRow key={x.date} day={x} low={low} high={high} />)}</List>;
          return (
            <>
              {d.stale ? <Notice tone="yellow">The weather service is not answering. This is the last forecast we saved.</Notice> : null}
              {d.current ? (
                <Card>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                    <Icon name={WEATHER_ICONS[d.current.icon] ?? 'weather-cloudy'} size={64} />
                    <View style={{ flex: 1 }}><T kind="display">{temp(d.current.tempC, units)}</T><T kind="strong">{d.current.label}</T></View>
                  </View>
                  <T kind="small" tone="muted">{`Feels like ${temp(d.current.feelsC, units)}. Wind ${wind(d.current.windKmh, units)}. Humidity ${Math.round(d.current.humidity)}%.`}</T>
                </Card>
              ) : null}
              {tripId && d.trip ? (
                <Section title={`Your trip, ${dayRange(d.trip.startDate, d.trip.endDate)}`}>
                  {tripDays.length ? rows(tripDays) : <T tone="muted">{d.trip.status === 'past' ? 'This trip is over.' : 'The forecast reaches 16 days ahead. Come back closer to the trip.'}</T>}
                  {tripDays.length && tripDays.length < d.trip.days && d.trip.status === 'upcoming' ? <T kind="small" tone="muted">{`${plural(d.trip.days - tripDays.length, 'day')} of the trip are beyond the forecast.`}</T> : null}
                  <ActionError error={error} />
                  {check ? <Notice tone={check.days.length ? 'yellow' : 'green'} icon={check.days.length ? 'umbrella' : 'check-circle'}>{check.days.length
                    ? check.days.map((x) => `${longDay(x.date)}: ${x.adverse.map((a) => a.text.toLowerCase()).join(', ')}. ${x.adverse[0].advice ?? ''}`).join('\n')
                    : check.checkedDays ? `No rain, storms or extreme temperatures in ${plural(check.checkedDays, 'day')}.` : 'There is no forecast for your dates yet.'}</Notice>
                    : <Button kind="secondary" icon="weather-lightning-rainy" label="Check my trip for bad weather" busy={!!busy} onPress={() => run('check', async () => setCheck(await callCloud<Check>('checkWeather', { tripId })))} />}
                </Section>
              ) : null}
              {others.length ? <Section title={tripId ? 'Other days' : 'Next 16 days'}>{rows(others)}</Section> : null}
              <DataNote source="Weather data by Open-Meteo.com, CC BY 4.0" at={d.fetchedAt} stale={d.stale} />
            </>
          );
        }}
      </Async>
    </Screen>
  );
}
