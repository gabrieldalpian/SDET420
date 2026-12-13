/** Screen 14. Create trip. */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { ActionError, Screen } from '@/components/screen';
import { checkTrip, TripFields, tripParams, type TripForm } from '@/components/trip-form';
import { Button, PickerField } from '@/components/ui';
import { callCloud, useAction } from '@/lib/cloud';
import { addDays, today } from '@/lib/format';
import { usePrefs } from '@/lib/session';
import type { Trip } from '@/lib/types';

export default function NewTrip() {
  const { destinationId, name, country } = useLocalSearchParams<{ destinationId?: string; name?: string; country?: string }>();
  const prefs = usePrefs();
  const { busy, error, run } = useAction();
  const [tried, setTried] = useState(false);
  const [form, setForm] = useState<TripForm>({ title: '', start: null, end: null, budget: '', currency: prefs.homeCurrency, interests: prefs.interests, pace: prefs.pace, notes: '' });
  const problems = checkTrip(form);
  const submit = () => {
    setTried(true);
    if (!destinationId || problems.dates || problems.budget) return;
    run('create', async () => {
      const { trip } = await callCloud<{ trip: Trip }>('createTrip', { destinationId, ...tripParams(form) });
      router.replace(`/trip/${trip.id}`);
    });
  };
  return (
    <Screen title="New trip" footer={<><ActionError error={error} /><Button label="Create trip" busy={!!busy} onPress={submit} /></>}>
      <PickerField label="Destination" icon="magnify" placeholder="Choose a city" value={name ? [name, country].filter(Boolean).join(', ') : ''} onPress={() => router.push({ pathname: '/search', params: { pick: '1' } })} error={tried && !destinationId ? 'Choose a city.' : null} />
      {/* Yesterday stays open for travellers whose day already changed at the destination. */}
      <TripFields form={form} set={(c) => setForm((f) => ({ ...f, ...c }))} tried={tried} minDate={addDays(today(), -1)} titleHint={name ? `${name} trip` : 'Summer break'} />
    </Screen>
  );
}
