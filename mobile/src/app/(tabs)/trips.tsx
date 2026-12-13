/** Screen 13. My trips: invitations, upcoming and past. */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionError, Async, Empty, Screen } from '@/components/screen';
import { TripSign } from '@/components/trip';
import { Button, Card, Icon, IconButton, List, Row, Section, Segments, T } from '@/components/ui';
import { callCloud, useAction, useCloud } from '@/lib/cloud';
import { dayRange, money } from '@/lib/format';
import type { Invitation, Trip } from '@/lib/types';
import { useTheme } from '@/theme';

interface Data { upcoming: Trip[]; past: Trip[]; invitations: Invitation[] }
export default function Trips() {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const state = useCloud<Data>('listTrips');
  const { c } = useTheme();
  const { busy, error, run } = useAction();
  const answer = (i: Invitation, accept: boolean) => run(`${i.id}${accept}`, async () => {
    const r = await callCloud<{ tripId: string | null }>('respondToInvite', { memberId: i.id, accept });
    await state.refresh();
    if (r.tripId) router.push(`/trip/${r.tripId}`);
  });
  const create = () => router.push('/trip/new');
  return (
    <Screen title="My trips" back={false} state={state} right={<IconButton icon="plus-circle" label="New trip" color={c.greenText} onPress={create} />}>
      <Async state={state}>
        {(d) => (
          <>
            {d.invitations.length ? (
              <Section title="Invitations">
                {d.invitations.map((i) => (
                  <Card key={i.id}>
                    <Row icon="account-plus" iconColor="green" title={i.trip.title} subtitle={`${i.trip.destination.name}, ${dayRange(i.trip.startDate, i.trip.endDate)}. From ${i.invitedBy}, you can ${i.role === 'editor' ? 'edit the trip' : 'view the trip'}.`} />
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Button style={{ flex: 1 }} label="Accept" busy={busy === `${i.id}true`} onPress={() => answer(i, true)} />
                      <Button style={{ flex: 1 }} kind="secondary" label="Decline" busy={busy === `${i.id}false`} onPress={() => answer(i, false)} />
                    </View>
                  </Card>
                ))}
              </Section>
            ) : null}
            <ActionError error={error} />
            <Segments value={tab} onChange={setTab} options={[{ value: 'upcoming', label: `Upcoming (${d.upcoming.length})` }, { value: 'past', label: `Past (${d.past.length})` }]} />
            {tab === 'upcoming' ? (d.upcoming.length
              ? <View style={{ gap: 14 }}>{d.upcoming.map((t) => (
                <TripSign key={t.id} trip={t} onPress={() => router.push(`/trip/${t.id}`)}>
                  {t.role !== 'owner' ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon name="account-group" size={18} color="#FFFFFF" /><T kind="small" tone="onGreen">Shared with you</T></View> : null}
                </TripSign>))}
              <Button kind="secondary" icon="plus" label="New trip" onPress={create} /></View>
              : <Empty icon="bag-suitcase-outline" title="No upcoming trips" text="Choose a city and dates to start." action={{ label: 'Plan a trip', onPress: create }} />)
              : (d.past.length
                ? <List>{d.past.map((t) => <Row key={t.id} icon="check" title={t.title} subtitle={`${dayRange(t.startDate, t.endDate)}, ${money(t.spent, t.currency)} spent`} onPress={() => router.push(`/trip/${t.id}`)} />)}</List>
                : <Empty icon="history" title="No past trips" text="Trips move here when they end." />)}
          </>
        )}
      </Async>
    </Screen>
  );
}
