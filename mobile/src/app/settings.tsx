/** Screen 30. Settings: notifications, preferences, sign out. */
import { useCallback, useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { CurrencyField } from '@/components/pickers';
import { ActionError, Screen } from '@/components/screen';
import { InterestsField, PaceField } from '@/components/trip-form';
import { Button, Card, confirm, List, Notice, Section, Segments, Toggle } from '@/components/ui';
import { ALERTS } from '@/lib/catalog';
import { callCloud, useAction } from '@/lib/cloud';
import { PUSH_TEXT, registerForPush, type PushState } from '@/lib/push';
import { usePrefs, useSession } from '@/lib/session';
import type { AlertType, Preferences } from '@/lib/types';
import { useTheme, type Appearance } from '@/theme';

const RESULT: Record<string, string> = {
  sent: 'Sent. It should arrive in a few seconds.', no_device: 'No phone is registered for this account yet.', opted_out: 'Announcements are turned off above.',
  failed: 'Expo could not deliver it. See the notification history in the admin panel.', push_disabled: 'Push is switched off for the whole app.', duplicate: 'Please wait ten seconds between tests.',
};
export default function Settings() {
  const { savePreferences, signOut } = useSession();
  const saved = usePrefs();
  const { appearance, setAppearance } = useTheme();
  const { busy, error, run } = useAction();
  // Changes show at once. If saving fails, they go back to what the server has.
  const [pending, setPending] = useState<Partial<Preferences>>({});
  const prefs = { ...saved, ...pending };
  const [push, setPush] = useState<PushState | null>(null);
  const [test, setTest] = useState<string | null>(null);
  useEffect(() => { registerForPush(false).then(setPush).catch(() => setPush('off')); }, []);
  const save = useCallback(async (changes: Partial<Preferences>) => {
    setPending((p) => ({ ...p, ...changes }));
    await run('save', () => savePreferences(changes));
    setPending({});
  }, [run, savePreferences]);
  const turnOn = () => run('push', async () => setPush(await registerForPush(true)));
  const sendTest = () => run('test', async () => {
    const { statuses } = await callCloud<{ statuses: Record<string, number> }>('sendPushNotification', { target: 'me' });
    setTest(RESULT[Object.keys(statuses)[0]] ?? 'Done.');
  });
  const leave = async () => { if (await confirm('Sign out?', 'This phone stops receiving alerts for your trips.', 'Sign out')) run('out', signOut); };
  const alerts = Object.keys(ALERTS) as AlertType[];
  return (
    <Screen title="Settings">
      <ActionError error={error} />
      <Section title="Notifications">
        {push ? <Notice tone={push === 'on' ? 'green' : 'yellow'} icon={push === 'on' ? 'bell-ring' : 'bell-off-outline'} action={push === 'off' ? { label: 'Turn on', onPress: turnOn } : push === 'blocked' ? { label: 'Open', onPress: () => Linking.openSettings() } : undefined}>{PUSH_TEXT[push]}</Notice> : null}
        <List>
          <Toggle label="All notifications" hint="Alerts stay listed in the app when this is off" value={prefs.alerts.push} onChange={(on) => save({ alerts: { ...prefs.alerts, push: on } })} disabled={!!busy} />
          {alerts.map((k) => <Toggle key={k} label={ALERTS[k].label} hint={ALERTS[k].hint} value={prefs.alerts.push && prefs.alerts[k]} disabled={!prefs.alerts.push || !!busy} onChange={(on) => save({ alerts: { ...prefs.alerts, [k]: on } })} />)}
        </List>
        {test ? <Notice icon="bell">{test}</Notice> : null}
        <Button kind="secondary" icon="bell-ring-outline" label="Send me a test notification" busy={busy === 'test'} onPress={sendTest} />
      </Section>
      <Section title="Travel preferences">
        <Card style={{ gap: 20 }}>
          <InterestsField value={prefs.interests} onChange={(interests) => save({ interests })} />
          <PaceField value={prefs.pace} onChange={(pace) => save({ pace })} />
          <CurrencyField label="Home currency" value={prefs.homeCurrency} onChange={(homeCurrency) => save({ homeCurrency })} />
          <Segments label="Units" options={[{ value: 'metric', label: '°C and km' }, { value: 'imperial', label: '°F and miles' }]} value={prefs.units} onChange={(units) => save({ units })} />
        </Card>
      </Section>
      <Section title="Appearance"><Segments<Appearance> options={[{ value: 'system', label: 'Phone setting' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} value={appearance} onChange={setAppearance} /></Section>
      <View><Button kind="danger" icon="logout" label="Sign out" busy={busy === 'out'} onPress={leave} /></View>
    </Screen>
  );
}
