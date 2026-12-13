/** Screen 5. Forgot password. */
import { useState } from 'react';
import { View } from 'react-native';

import { ActionError, goBack, Screen } from '@/components/screen';
import { Button, Field, Notice, T } from '@/components/ui';
import { useAction } from '@/lib/cloud';
import Parse from '@/lib/parse';
import { checkEmail } from '@/lib/validate';

export default function ForgotPassword() {
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState('');
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState(false);
  const problem = checkEmail(email);
  const submit = () => {
    setTried(true);
    if (problem) return;
    run('reset', async () => {
      try {
        await Parse.User.requestPasswordReset(email.trim().toLowerCase());
      } catch (e) {
        // Same answer for unknown addresses, so this screen does not reveal who has an account.
        if ((e as { code?: number }).code !== Parse.Error.EMAIL_NOT_FOUND) throw e;
      }
      setSent(true);
    });
  };
  return (
    <Screen title="">
      <View style={{ gap: 8 }}>
        <T kind="display" accessibilityRole="header">Reset password</T>
        <T tone="muted">We send you a link to choose a new password.</T>
      </View>
      {sent ? (
        <View style={{ gap: 16 }}>
          <Notice icon="email-check">{`If ${email.trim()} has an account, the link is on its way. Check the spam folder too.`}</Notice>
          <Button label="Back to sign in" onPress={goBack} />
          <Button kind="quiet" label="Use another e-mail" onPress={() => { setSent(false); setTried(false); }} />
        </View>
      ) : (
        <View style={{ gap: 16 }}>
          <Field label="E-mail" value={email} onChangeText={setEmail} error={tried ? problem : null} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" onSubmitEditing={submit} />
          <ActionError error={error} />
          <Button label="Send link" busy={!!busy} onPress={submit} />
        </View>
      )}
    </Screen>
  );
}
