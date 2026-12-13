/** Screen 29. Profile. */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionError, Screen } from '@/components/screen';
import { SignPanel } from '@/components/trip';
import { Button, Field, List, Notice, Row, T } from '@/components/ui';
import { useAction } from '@/lib/cloud';
import { MONTHS_LONG } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { User } from '@/lib/types';

function ProfileForm({ user }: { user: User }) {
  const { saveProfile } = useSession();
  const { busy, error, run } = useAction();
  const [name, setName] = useState(user.displayName);
  const [city, setCity] = useState(user.homeCity);
  const [saved, setSaved] = useState(false);
  const changed = name.trim() !== user.displayName || city.trim() !== user.homeCity;
  const save = () => run('save', async () => { await saveProfile({ displayName: name.trim(), homeCity: city.trim() }); setSaved(true); });
  return (
    <View style={{ gap: 16 }}>
      <Field label="Name" value={name} onChangeText={(v) => { setName(v); setSaved(false); }} maxLength={60} error={name.trim() ? null : 'Enter your name.'} />
      <Field label="Home city" placeholder="Newark" value={city} onChangeText={(v) => { setCity(v); setSaved(false); }} maxLength={80} hint="Used to know if you need a passport on the packing list." />
      <ActionError error={error} />
      {saved && !changed ? <Notice>Profile saved.</Notice> : null}
      <Button label="Save profile" busy={!!busy} disabled={!changed || !name.trim()} onPress={save} />
    </View>
  );
}
export default function ProfileScreen() {
  const { profile } = useSession();
  if (!profile) return null;
  const { user } = profile;
  const since = user.createdAt ? new Date(user.createdAt) : null;
  return (
    <Screen title="Profile" back={false}>
      <SignPanel>
        <T kind="display" tone="onGreen" numberOfLines={1} adjustsFontSizeToFit>{user.displayName || 'Traveller'}</T>
        <T tone="onGreen" numberOfLines={1}>{user.email}</T>
        {since ? <T kind="small" tone="onGreen">{`Travelling with us since ${MONTHS_LONG[since.getMonth()]} ${since.getFullYear()}`}</T> : null}
      </SignPanel>
      <ProfileForm key={`${user.displayName}|${user.homeCity}`} user={user} />
      <List>
        <Row icon="heart" iconColor="brown" title="Favorites" subtitle="Saved cities and sights" onPress={() => router.push('/favorites')} />
        <Row icon="swap-horizontal" iconColor="green" title="Currency converter" onPress={() => router.push('/currency')} />
        <Row icon="cog" title="Settings" subtitle="Notifications, interests, units, sign out" onPress={() => router.push('/settings')} />
      </List>
    </Screen>
  );
}
