/** Screen 26. Packing checklist. */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ActionError, Async, Empty, Screen } from '@/components/screen';
import { Bar, Button, Card, Field, Icon, IconButton, List, Notice, Section, T } from '@/components/ui';
import { callCloud, useAction, useCloud } from '@/lib/cloud';
import { plural } from '@/lib/format';
import type { PackingItem, Trip } from '@/lib/types';
import { useTheme } from '@/theme';

interface Data { trip: Trip; items: PackingItem[]; completed: number; added?: number; removed?: number; usedForecast?: boolean }
export default function Packing() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const state = useCloud<Data>('listPacking', { tripId: id });
  const { busy, error, run, setError } = useAction();
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const canEdit = !!state.data && state.data.trip.role !== 'viewer';
  const update = (d: Data, items: PackingItem[]) => state.setData({ ...d, items, completed: items.filter((i) => i.completed).length });

  const suggest = () => run('suggest', async () => {
    const d = await callCloud<Data>('generatePackingList', { tripId: id });
    state.setData(d);
    setMessage(`${d.added ? `${plural(d.added, 'item')} added` : 'Your list is up to date'}${d.removed ? `, ${d.removed} no longer needed` : ''}. ${d.usedForecast ? 'Based on the forecast.' : 'Plan again when the forecast is out.'}`);
  });
  const add = (d: Data) => run('add', async () => {
    const { item } = await callCloud<{ item: PackingItem }>('savePackingItem', { tripId: id, label: text });
    update(d, [...d.items, item]);
    setText('');
  });
  // Show the tick at once, undo it when the server says no.
  const toggle = async (d: Data, item: PackingItem) => {
    const swap = (completed: boolean) => d.items.map((i) => (i.id === item.id ? { ...i, completed } : i));
    update(d, swap(!item.completed));
    try { await callCloud('savePackingItem', { tripId: id, itemId: item.id, completed: !item.completed }); } catch (e) { update(d, swap(item.completed)); setError(e as never); }
  };
  const remove = (d: Data, item: PackingItem) => run(`del${item.id}`, async () => {
    await callCloud('deletePackingItem', { tripId: id, itemId: item.id });
    update(d, d.items.filter((i) => i.id !== item.id));
  });
  return (
    <Screen title="Packing" subtitle={state.data?.trip.title} state={state}>
      <Async state={state}>
        {(d) => {
          const categories = [...new Set(d.items.map((i) => i.category))];
          return (
            <>
              {d.items.length ? <Card><T kind="title">{`${d.completed} of ${d.items.length} packed`}</T><Bar value={d.completed} max={d.items.length} height={14} /></Card> : null}
              {message ? <Notice>{message}</Notice> : null}
              <ActionError error={error} />
              {canEdit ? (
                <>
                  {d.items.length ? <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
                    <View style={{ flex: 1 }}><Field label="Add your own" placeholder="Book, gift, umbrella..." value={text} onChangeText={setText} maxLength={60} onSubmitEditing={() => text.trim() && add(d)} returnKeyType="done" /></View>
                    <Button label="Add" busy={busy === 'add'} disabled={!text.trim()} onPress={() => add(d)} />
                  </View> : null}
                  {d.items.length ? <Button kind="secondary" icon="auto-fix" label="Update suggestions" busy={busy === 'suggest'} onPress={suggest} /> : null}
                </>
              ) : null}
              {!d.items.length ? <Empty icon="bag-checked" title="Nothing to pack yet" text={canEdit ? 'We suggest items from the length of the trip, the forecast and your interests.' : 'An editor of this trip can create the list.'} action={canEdit ? { label: busy === 'suggest' ? 'Making the list...' : 'Suggest a list', onPress: suggest } : undefined} /> : null}
              {categories.map((category) => (
                <Section key={category} title={category}>
                  <List>
                    {d.items.filter((i) => i.category === category).map((i) => (
                      <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Pressable disabled={!canEdit} accessibilityRole="checkbox" accessibilityLabel={i.quantity > 1 ? `${i.label}, ${i.quantity}` : i.label} accessibilityState={{ checked: i.completed, disabled: !canEdit }} onPress={() => toggle(d, i)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
                          <Icon name={i.completed ? 'checkbox-marked' : 'checkbox-blank-outline'} size={26} color={i.completed ? c.greenText : c.faint} />
                          <T style={{ flex: 1, textDecorationLine: i.completed ? 'line-through' : 'none' }} tone={i.completed ? 'muted' : 'ink'}>{i.label}</T>
                          {i.quantity > 1 ? <T kind="label" tone="muted">{`× ${i.quantity}`}</T> : null}
                        </Pressable>
                        {canEdit ? <IconButton icon="close" label={`Remove ${i.label}`} color={c.faint} onPress={() => remove(d, i)} /> : null}
                      </View>
                    ))}
                  </List>
                </Section>
              ))}
            </>
          );
        }}
      </Async>
    </Screen>
  );
}
