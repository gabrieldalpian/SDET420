/** Screen 18. Generate itinerary: planning preferences. */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { TimeField } from '@/components/pickers';
import { ActionError, Async, Loading, Screen } from '@/components/screen';
import { InterestsField, PaceField } from '@/components/trip-form';
import { Button, List, Notice, Row, T } from '@/components/ui';
import { callCloud, useAction, useCloud } from '@/lib/cloud';
import { dayRange, plural, shortDay } from '@/lib/format';
import type { Interest, Itinerary, Pace } from '@/lib/types';

const STAGES = ['Finding sights in the city', 'Checking the forecast', 'Grouping nearby stops', 'Fitting everything into your days'];
function Working() {
  const [stage, setStage] = useState(0);
  useEffect(() => { const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 3500); return () => clearInterval(t); }, []);
  return <Loading text={`${STAGES[stage]}. A city that is new to TripSmart can take half a minute.`} />;
}

function Form({ plan }: { plan: Itinerary }) {
  const { trip } = plan;
  const { busy, error, run } = useAction();
  const [interests, setInterests] = useState<Interest[]>(trip.interests);
  const [pace, setPace] = useState<Pace>(trip.pace);
  const [dayStart, setDayStart] = useState('09:30');
  const [result, setResult] = useState<Itinerary | null>(null);
  const all = plan.days.flatMap((d) => d.activities);
  const manual = all.filter((a) => a.source === 'manual').length;
  const generate = () => run('go', async () => setResult(await callCloud<Itinerary>('generateItinerary', { tripId: trip.id, interests, pace, dayStart })));
  const open = () => router.dismissTo(`/trip/${trip.id}/itinerary`);
  const g = result?.generated;

  if (busy) return <Screen title="Planning your days" back={false}><Working /></Screen>;
  if (g) {
    return (
      <Screen title="Plan is ready" footer={<Button label="See the plan" onPress={open} />}>
        <Notice>{`${plural(g.planned, 'stop')} over ${plural(trip.days, 'day')} in ${trip.destination.name}.`}</Notice>
        <List>
          <Row icon="map-marker" iconColor="brown" title={plural(g.planned, 'new stop')} subtitle={g.source === 'overpass' ? 'Chosen from OpenStreetMap and Wikipedia' : 'Chosen from Wikipedia'} />
          {g.kept ? <Row icon="hand-back-right" iconColor="green" title={`${plural(g.kept, 'activity', 'activities')} of yours kept`} subtitle="New stops were planned around them" /> : null}
          {g.wetDays.length ? <Row icon="umbrella" iconColor="yellow" title={`Indoor stops on ${g.wetDays.map(shortDay).join(', ')}`} subtitle="Rain is likely" /> : null}
          {g.daysWithoutForecast ? <Row icon="weather-cloudy-clock" title={`${plural(g.daysWithoutForecast, 'day')} without forecast`} subtitle="Planned without guessing the weather. Plan again closer to the trip." /> : null}
        </List>
      </Screen>
    );
  }
  return (
    <Screen title="Plan my days" subtitle={`${trip.destination.name}, ${dayRange(trip.startDate, trip.endDate)}`} footer={<><ActionError error={error} /><Button icon="map-marker-path" label={all.length ? 'Plan again' : 'Create the plan'} onPress={generate} /></>}>
      <InterestsField label="What do you want to see?" value={interests} onChange={setInterests} />
      {!interests.length ? <T kind="small" tone="muted">Nothing chosen: we pick the best known sights.</T> : null}
      <PaceField value={pace} onChange={setPace} />
      <View style={{ flexDirection: 'row' }}><TimeField label="Start the day at" value={dayStart} onChange={setDayStart} min="06:00" max="14:00" /></View>
      {all.length ? <Notice tone="yellow" icon="information">{`This replaces ${plural(all.length - manual, 'suggested stop')}.${manual ? ` ${manual === 1 ? 'The activity' : `The ${manual} activities`} you added or changed will stay.` : ''}`}</Notice> : null}
    </Screen>
  );
}
export default function Generate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useCloud<Itinerary>('getItinerary', { tripId: id });
  if (state.data) return <Form key={id} plan={state.data} />;
  return <Screen title="Plan my days"><Async state={state}>{() => null}</Async></Screen>;
}
