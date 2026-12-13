/** Screen 27. Travel companions. */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionError, Async, Screen } from '@/components/screen';
import { Button, Card, confirm, Field, List, Notice, Row, Section, Segments, T } from '@/components/ui';
import { callCloud, useAction, useCloud } from '@/lib/cloud';
import type { Member, Trip } from '@/lib/types';
import { checkEmail } from '@/lib/validate';

interface Data { trip: Trip; members: Member[] }
const ROLE = { owner: 'Owner', editor: 'Can edit', viewer: 'Can view' };
export default function Companions() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useCloud<Data>('listTripMembers', { tripId: id });
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [tried, setTried] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const problem = checkEmail(email);
  const invite = () => {
    setTried(true);
    if (problem) return;
    run('invite', async () => {
      const d = await callCloud<Data & { invited: string }>('inviteTripMember', { tripId: id, email, role });
      state.setData({ trip: d.trip, members: d.members });
      setMessage(`Invitation sent to ${d.invited}. New users see it as soon as they register with this e-mail.`);
      setEmail(''); setTried(false);
    });
  };
  const change = (label: string, name: string, params: object) => run(label, async () => { state.setData(await callCloud<Data>(name, { tripId: id, ...params })); setOpen(null); });
  const remove = async (m: Member) => {
    const waiting = m.status !== 'accepted';
    if (await confirm(waiting ? 'Cancel this invitation?' : `Remove ${m.name || m.email}?`, waiting ? m.email : 'They lose access to the trip at once. Their expenses stay.', waiting ? 'Cancel invitation' : 'Remove', true)) change(`rm${m.id}`, 'removeTripMember', { memberId: m.id });
  };
  const leave = async (m: Member) => {
    if (await confirm('Leave this trip?', 'You will need a new invitation to come back.', 'Leave', true)) run('leave', async () => { await callCloud('removeTripMember', { tripId: id, memberId: m.id }); router.dismissTo('/trips'); });
  };
  return (
    <Screen title="Companions" subtitle={state.data?.trip.title} state={state}>
      <Async state={state}>
        {(d) => {
          const owner = d.trip.role === 'owner';
          const me = d.members.find((m) => m.isMe);
          const status = (m: Member) => (m.status === 'accepted' ? ROLE[m.role] : m.status === 'pending' ? `${ROLE[m.role]}, invited` : 'Declined');
          return (
            <>
              <List>
                {d.members.map((m) => {
                  const manage = owner && m.role !== 'owner';
                  return (
                    <View key={m.id}>
                      <Row icon={m.status === 'accepted' ? 'account' : 'email-outline'} iconColor={m.status === 'accepted' ? 'green' : 'plain'} title={`${m.name || m.email}${m.isMe ? ' (you)' : ''}`} subtitle={[status(m), m.name && m.email && !m.isMe ? m.email : ''].filter(Boolean).join(', ')} right={manage ? undefined : null} onPress={manage ? () => setOpen(open === m.id ? null : m.id) : undefined} />
                      {open === m.id ? (
                        <View style={{ gap: 10, paddingBottom: 14 }}>
                          {m.status !== 'declined' ? <Segments options={[{ value: 'viewer', label: 'Can view' }, { value: 'editor', label: 'Can edit' }]} value={m.role as 'viewer' | 'editor'} onChange={(r) => change(`role${m.id}`, 'updateTripMember', { memberId: m.id, role: r })} /> : null}
                          <Button kind="danger" label={m.status === 'accepted' ? 'Remove from trip' : m.status === 'pending' ? 'Cancel invitation' : 'Remove from list'} busy={busy === `rm${m.id}`} onPress={() => remove(m)} />
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </List>
              {message ? <Notice icon="email-check">{message}</Notice> : null}
              <ActionError error={error} />
              {owner ? (
                <Section title="Invite someone">
                  <Card style={{ gap: 16 }}>
                    <Field label="E-mail" value={email} onChangeText={(v) => { setEmail(v); setMessage(null); }} error={tried ? problem : null} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} onSubmitEditing={invite} />
                    <Segments label="They can" options={[{ value: 'editor', label: 'Edit the plan' }, { value: 'viewer', label: 'Only view' }]} value={role} onChange={setRole} />
                    <T kind="small" tone="muted">{role === 'editor' ? 'Editors change the itinerary and packing list and add expenses. Only you can change dates, budget and people.' : 'Viewers see everything in the trip but cannot change it.'}</T>
                    <Button icon="email-fast" label="Send invitation" busy={busy === 'invite'} onPress={invite} />
                  </Card>
                </Section>
              ) : me ? <Button kind="danger" icon="exit-run" label="Leave trip" busy={busy === 'leave'} onPress={() => leave(me)} /> : null}
            </>
          );
        }}
      </Async>
    </Screen>
  );
}
