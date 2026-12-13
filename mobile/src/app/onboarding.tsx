/** Screen 2. Onboarding. */
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SignPanel } from '@/components/trip';
import { Button, Icon, T } from '@/components/ui';
import type { IconName } from '@/lib/catalog';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme';

const STEPS: { icon: IconName; sign: [string, string][]; title: string; text: string }[] = [
  { icon: 'map-search', sign: [['Lisbon', '3'], ['Porto', '2'], ['Sintra', '1']], title: 'Find where to go', text: 'Look up any city. See its sights, the weather this week and public holidays before you book.' },
  { icon: 'map-marker-path', sign: [['Castle', '09:30'], ['Market', '12:15'], ['Museum', '14:00']], title: 'Get a plan for every day', text: 'TripSmart groups nearby sights, leaves time for lunch and moves you indoors when rain is coming.' },
  { icon: 'cash-multiple', sign: [['Budget', '900'], ['Spent', '340'], ['Left', '560']], title: 'Travel together, spend wisely', text: 'Invite companions, record expenses in any currency and get a warning before the money runs out.' },
];

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const { finishOnboarding } = useSession();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  const finish = (to: '/register' | '/login') => { finishOnboarding(); router.replace(to); };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 16, paddingHorizontal: 20, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
      <View style={{ flex: 1, justifyContent: 'center', gap: 28 }}>
        <SignPanel>
          <Icon name={s.icon} size={44} color="#FFFFFF" />
          {s.sign.map(([place, number]) => (
            <View key={place} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <T kind="display" tone="onGreen">{place}</T><T kind="display" tone="onGreen">{number}</T>
            </View>
          ))}
        </SignPanel>
        <View style={{ gap: 8 }}>
          <T kind="title" accessibilityRole="header">{s.title}</T>
          <T tone="muted">{s.text}</T>
        </View>
        <View accessibilityLabel={`Step ${step + 1} of ${STEPS.length}`} style={{ flexDirection: 'row', gap: 8 }}>
          {STEPS.map((x, i) => <View key={x.title} style={{ height: 6, width: i === step ? 28 : 12, borderRadius: 3, backgroundColor: i === step ? c.green : c.line }} />)}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <Button label={last ? 'Create an account' : 'Next'} onPress={() => (last ? finish('/register') : setStep(step + 1))} />
        <Button kind="quiet" label={last ? 'I already have an account' : 'Skip'} onPress={() => finish('/login')} />
      </View>
    </View>
  );
}
