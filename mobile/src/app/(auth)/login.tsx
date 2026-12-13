/** Screen 3. Login. */
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ActionError, Screen } from '@/components/screen';
import { Button, Field, Icon, IconButton, T } from '@/components/ui';
import { useAction } from '@/lib/cloud';
import { useSession } from '@/lib/session';
import { checkEmail } from '@/lib/validate';
import { useTheme } from '@/theme';

export default function Login() {
  const { signIn } = useSession();
  const { c } = useTheme();
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [tried, setTried] = useState(false);
  const problems = { email: checkEmail(email), password: password ? null : 'Enter your password.' };
  const submit = () => {
    setTried(true);
    if (problems.email || problems.password) return;
    run('in', () => signIn(email, password));
  };
  return (
    <Screen title="" back={false}>
      <View style={{ gap: 8 }}>
        <Icon name="sign-direction" size={46} color={c.greenText} />
        <T kind="display" accessibilityRole="header">Sign in</T>
        <T tone="muted">Your trips are waiting where you left them.</T>
      </View>
      <View style={{ gap: 16 }}>
        <Field label="E-mail" icon="email-outline" value={email} onChangeText={setEmail} error={tried ? problems.email : null} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" />
        <Field label="Password" icon="lock-outline" value={password} onChangeText={setPassword} error={tried ? problems.password : null} secureTextEntry={!show} autoComplete="current-password" textContentType="password" onSubmitEditing={submit} returnKeyType="go"
          right={<IconButton icon={show ? 'eye-off' : 'eye'} label={show ? 'Hide password' : 'Show password'} onPress={() => setShow(!show)} color={c.muted} />} />
        <ActionError error={error} />
        <Button label="Sign in" busy={!!busy} onPress={submit} />
        <Button kind="quiet" label="Forgot password?" onPress={() => router.push('/forgot-password')} />
      </View>
      <Link href="/register" style={{ alignSelf: 'center', paddingVertical: 12 }}><T>New here? <T kind="strong" tone="greenText">Create an account</T></T></Link>
    </Screen>
  );
}
