/** Screen 19. Edit itinerary: reorder, change, move, add and remove activities. */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DayStrip, firstDay } from '@/components/day-strip';
import { Stepper, TimeField } from '@/components/pickers';
import { ActionError, Async, Empty, Screen } from '@/components/screen';
import { Button, Card, Chips, confirm, Field, IconButton, Notice, Pictogram, T } from '@/components/ui';
import { place, PLACE_CATEGORIES } from '@/lib/catalog';
import { callCloud, useAction, useCloud } from '@/lib/cloud';
import { duration, endTime, longDay, plural } from '@/lib/format';
import type { Activity, Itinerary } from '@/lib/types';

interface Draft { id: string | null; title: string; category: string; date: string; startTime: string; duration: number; notes: string; auto: boolean }
const MANUAL = ['food', 'landmark', 'shopping', 'theatre', 'other'];

function ActivityForm({ draft, set, days, fromAttraction }: { draft: Draft; set: (c: Partial<Draft>) => void; days: string[]; fromAttraction: boolean }) {
  const kinds = MANUAL.includes(draft.category) ? MANUAL : [draft.category, ...MANUAL];
  return (
    <View style={{ gap: 18 }}>
      <Field label="Activity" placeholder="Dinner with Ana" value={draft.title} onChangeText={(title) => set({ title })} maxLength={120} />
      {!fromAttraction ? <Chips color="brown" label="Type" options={kinds.filter((k) => PLACE_CATEGORIES.includes(k)).map((k) => ({ value: k, label: place(k).label, icon: place(k).icon }))} selected={[draft.category]} onToggle={(category) => set({ category })} /> : null}
      <Chips label="Day" options={days.map((d) => ({ value: d, label: longDay(d) }))} selected={[draft.date]} onToggle={(date) => set({ date })} />
      <Chips label="Time" options={[{ value: 'auto', label: 'First free time' }, { value: 'set', label: 'Choose a time' }]} selected={[draft.auto ? 'auto' : 'set']} onToggle={(v) => set({ auto: v === 'auto' })} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {!draft.auto ? <TimeField label="Starts" value={draft.startTime} onChange={(startTime) => set({ startTime })} /> : null}
        <Stepper label="Takes" value={duration(draft.duration)} onDown={() => set({ duration: Math.max(15, draft.duration - 15) })} onUp={() => set({ duration: Math.min(720, draft.duration + 15) })} downDisabled={draft.duration <= 15} upDisabled={draft.duration >= 720} />
      </View>
      <Field label="Notes" multiline placeholder="Booking number, what to bring..." value={draft.notes} onChangeText={(notes) => set({ notes })} maxLength={1000} />
    </View>
  );
}

function Editor({ plan, setPlan, initialDay, startAdding }: { plan: Itinerary; setPlan: (p: Itinerary) => void; initialDay: string; startAdding: boolean }) {
  const { trip } = plan;
  const blank = (date: string): Draft => ({ id: null, title: '', category: 'food', date, startTime: '19:00', duration: 60, notes: '', auto: true });
  const [date, setDate] = useState(initialDay);
  const [draft, setDraft] = useState<Draft | null>(startAdding ? blank(initialDay) : null);
  const [message, setMessage] = useState<string | null>(null);
  const { busy, error, run, setError } = useAction();
  const day = plan.days.find((d) => d.date === date) ?? plan.days[0];
  const list = day.activities;
  const days = plan.days.map((d) => d.date);

  const act = (label: string, name: string, params: object, done?: (p: Itinerary) => string | null) => run(label, async () => {
    setMessage(null);
    const next = await callCloud<Itinerary>(name, { tripId: trip.id, ...params });
    setPlan({ ...next });
    if (done) setMessage(done(next));
    return true;
  });
  const move = (index: number, by: number) => {
    const ids = list.map((a) => a.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    act(`move${list[index].id}`, 'reorderActivities', { date: day.date, activityIds: ids });
  };
  const remove = async (a: Activity) => {
    if (await confirm('Remove this activity?', `${a.title}, ${a.startTime}`, 'Remove', true)) act(`del${a.id}`, 'deleteActivity', { activityId: a.id });
  };
  const optimise = (whole: boolean) => act(whole ? 'all' : 'day', 'optimizeItinerary', whole ? {} : { date: day.date }, (p) => (p.optimized?.changed
    ? `Shorter route: ${p.optimized.beforeKm} km became ${p.optimized.afterKm} km.` : 'This is already the shortest order we can find.'));
  const edit = (a: Activity) => { setError(null); setDraft({ id: a.id, title: a.title, category: a.category, date: day.date, startTime: a.startTime, duration: a.duration, notes: a.notes, auto: false }); };
  const save = async () => {
    if (!draft) return;
    const original = draft.id ? list.find((a) => a.id === draft.id) : undefined;
    const ok = await act('save', 'saveActivity', {
      ...(draft.id ? { activityId: draft.id } : {}), title: draft.title, notes: draft.notes, duration: draft.duration, date: draft.date,
      ...(original?.attractionId ? {} : { category: draft.category }), ...(draft.auto ? {} : { startTime: draft.startTime }),
    });
    if (ok) { setDate(draft.date); setDraft(null); }
  };

  if (draft) {
    return (
      <Screen title={draft.id ? 'Change activity' : 'Add activity'} back={false} right={<IconButton icon="close" label="Cancel" onPress={() => { setDraft(null); setError(null); }} />}
        footer={<><ActionError error={error} /><Button label={draft.id ? 'Save activity' : 'Add to plan'} busy={busy === 'save'} disabled={!draft.title.trim()} onPress={save} /></>}>
        <ActivityForm draft={draft} set={(c) => setDraft({ ...draft, ...c })} days={days} fromAttraction={!!list.find((a) => a.id === draft.id)?.attractionId} />
      </Screen>
    );
  }
  return (
    <Screen title="Edit itinerary" subtitle={trip.title} footer={<Button icon="plus" label="Add activity" onPress={() => { setError(null); setDraft(blank(day.date)); }} />}>
      <DayStrip days={plan.days.map((d) => ({ date: d.date, wet: d.weather?.wet }))} value={day.date} onChange={(d) => { if (d) setDate(d); setMessage(null); }} />
      {message ? <Notice icon="map-check">{message}</Notice> : null}
      <ActionError error={error} />
      <T kind="title">{longDay(day.date)}</T>
      {list.length ? (
        <View style={{ gap: 12, opacity: busy ? 0.6 : 1 }}>
          {list.map((a, i) => (
            <Card key={a.id} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Pictogram icon={place(a.category).icon} color="brown" />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T kind="strong" numberOfLines={2}>{a.title}</T>
                  <T kind="small" tone="muted">{`${a.startTime} to ${endTime(a.startTime, a.duration)}${a.source === 'manual' ? ', yours' : ''}`}</T>
                </View>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <IconButton icon="arrow-up" label={`Move ${a.title} earlier`} disabled={i === 0 || !!busy} onPress={() => move(i, -1)} />
                <IconButton icon="arrow-down" label={`Move ${a.title} later`} disabled={i === list.length - 1 || !!busy} onPress={() => move(i, 1)} />
                <IconButton icon="pencil" label={`Change ${a.title}`} disabled={!!busy} onPress={() => edit(a)} />
                <IconButton icon="delete-outline" label={`Remove ${a.title}`} disabled={!!busy} onPress={() => remove(a)} />
              </View>
            </Card>
          ))}
        </View>
      ) : <Empty icon="calendar-blank-outline" title="Nothing on this day" text="Add an activity, or move one here from another day." />}
      {list.length > 2 ? <Button kind="secondary" icon="map-marker-distance" label="Shortest route for this day" busy={busy === 'day'} disabled={!!busy && busy !== 'day'} onPress={() => optimise(false)} /> : null}
      {plan.days.filter((d) => d.activities.length).length > 1 ? <Button kind="secondary" icon="map-marker-multiple" label={`Group nearby stops across ${plural(trip.days, 'day')}`} busy={busy === 'all'} disabled={!!busy && busy !== 'all'} onPress={() => optimise(true)} /> : null}
      <T kind="small" tone="muted">Changing the order sets new times with travel and a lunch break. Activities you add or change are kept when you plan again.</T>
    </Screen>
  );
}
export default function EditItinerary() {
  const { id, date, add } = useLocalSearchParams<{ id: string; date?: string; add?: string }>();
  const state = useCloud<Itinerary>('getItinerary', { tripId: id });
  if (state.data) return <Editor plan={state.data} setPlan={state.setData} initialDay={date ?? firstDay(state.data.trip)} startAdding={add === '1'} />;
  return <Screen title="Edit itinerary"><Async state={state}>{() => null}</Async></Screen>;
}
