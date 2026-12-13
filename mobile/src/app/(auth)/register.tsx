/** Screen 4. Registration. */
import { Link } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CurrencyField } from '@/components/pickers';
import { ActionError, Screen } from '@/components/screen';
import { Button, Field, IconButton, T } from '@/components/ui';
import { useAction } from '@/lib/cloud';
import { useSession } from '@/lib/session';
import { checkEmail, checkPassword, required } from '@/lib/validate';
import { useTheme } from '@/theme';

export default function Register() {
  const { signUp } = useSession();
  const { c } = useTheme();
  const { busy, error, run } = useAction();
  const [form, setForm] = useState({ name: '', email: '', password: '', homeCurrency: 'USD' });
  const [show, setShow] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const problems = { name: required(form.name, 'your name'), email: checkEmail(form.email), password: checkPassword(form.password) };
  const submit = () => {
    setTried(true);
    if (problems.name || problems.email || problems.password) return;
    run('up', () => signUp(form));
  };
  return (
    <Screen title="">
      <View style={{ gap: 8 }}>
        <T kind="display" accessibilityRole="header">Create account</T>
        <T tone="muted">Invitations sent to this e-mail will be here when you are done.</T>
      </View>
      <View style={{ gap: 16 }}>
        <Field label="Name" value={form.name} onChangeText={set('name')} error={tried ? problems.name : null} hint="Your travel companions see this." autoComplete="name" textContentType="name" maxLength={60} />
        <Field label="E-mail" value={form.email} onChangeText={set('email')} error={tried ? problems.email : null} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" />
        <Field label="Password" value={form.password} onChangeText={set('password')} error={tried ? problems.password : null} hint="At least 8 characters." secureTextEntry={!show} autoComplete="new-password" textContentType="newPassword"
          right={<IconButton icon={show ? 'eye-off' : 'eye'} label={show ? 'Hide password' : 'Show password'} onPress={() => setShow(!show)} color={c.muted} />} />
        <CurrencyField label="Home currency" value={form.homeCurrency} onChange={set('homeCurrency')} offline />
        <ActionError error={error} />
        <Button label="Create account" busy={!!busy} onPress={submit} />
      </View>
      <Link href="/login" replace style={{ alignSelf: 'center', paddingVertical: 12 }}><T>Have an account? <T kind="strong" tone="greenText">Sign in</T></T></Link>
    </Screen>
  );
}
