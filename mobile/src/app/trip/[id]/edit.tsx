/** Screen 16. Edit trip. */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ActionError, Async, goBack, Screen } from '@/components/screen';
import { checkTrip, TripFields, tripParams, type TripForm } from '@/components/trip-form';
import { Button, confirm, Notice, T } from '@/components/ui';
import { AppError, callCloud, CONFIRM_NEEDED, useAction, useCloud } from '@/lib/cloud';
import { moneyInput } from '@/lib/format';
import type { Trip, TripSummary } from '@/lib/types';

function EditForm({ trip }: { trip: Trip }) {
  const { busy, error, run } = useAction();
  const [tried, setTried] = useState(false);
  const [form, setForm] = useState<TripForm>({
    title: trip.title, start: trip.startDate, end: trip.endDate, budget: trip.budget ? moneyInput(trip.budget, trip.currency) : '', currency: trip.currency,
    interests: trip.interests, pace: trip.pace, notes: trip.notes,
  });
  const problems = checkTrip(form);
  const newCurrency = form.currency !== trip.currency;
  const budgetUntouched = form.budget === (trip.budget ? moneyInput(trip.budget, trip.currency) : '');
  const submit = () => {
    setTried(true);
    if (problems.dates || problems.budget) return;
    run('save', async () => {
      const { budget, title, ...rest } = tripParams(form);
      // New currency and the same number: let the server convert the budget instead of relabelling it.
      const params = { tripId: trip.id, ...rest, title: title || `${trip.destination.name} trip`, ...(newCurrency && budgetUntouched ? {} : { budget }) };
      try {
        await callCloud('updateTrip', params);
      } catch (e) {
        if (!(e instanceof AppError) || e.code !== CONFIRM_NEEDED) throw e;
        if (!(await confirm('Remove planned activities?', e.message, 'Change dates', true))) return;
        await callCloud('updateTrip', { ...params, confirmRemoveDays: true });
      }
      goBack();
    });
  };
  const remove = async () => {
    if (!(await confirm('Delete this trip?', 'The plan, expenses and packing list are deleted for everyone in the trip. This cannot be undone.', 'Delete trip', true))) return;
    run('delete', async () => {
      await callCloud('deleteTrip', { tripId: trip.id, confirm: true });
      router.dismissTo('/trips');
    });
  };
  return (
    <Screen title="Edit trip" subtitle={trip.destination.name} footer={<><ActionError error={error} /><Button label="Save changes" busy={busy === 'save'} disabled={busy === 'delete'} onPress={submit} /></>}>
      <TripFields form={form} set={(c) => setForm((f) => ({ ...f, ...c }))} tried={tried} titleHint={`${trip.destination.name} trip`} />
      {newCurrency ? <Notice icon="swap-horizontal">{`All expenses will be converted to ${form.currency} with the rate of each day.${budgetUntouched && trip.budget ? ' The budget is converted too.' : ''}`}</Notice> : null}
      <T kind="small" tone="muted">If you move the trip and keep its length, the plan moves with it.</T>
      <Button kind="danger" icon="delete" label="Delete trip" busy={busy === 'delete'} disabled={busy === 'save'} onPress={remove} />
    </Screen>
  );
}
export default function EditTrip() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useCloud<TripSummary>('getTripSummary', { tripId: id });
  if (state.data) return <EditForm key={id} trip={state.data.trip} />;
  return <Screen title="Edit trip"><Async state={state}>{() => null}</Async></Screen>;
}
