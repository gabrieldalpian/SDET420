/** Screen 22. Currency converter. */
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { CurrencyField } from '@/components/pickers';
import { Async, DataNote, Screen } from '@/components/screen';
import { SignPanel } from '@/components/trip';
import { Chips, Field, IconButton, List, Row, T } from '@/components/ui';
import { useCloud } from '@/lib/cloud';
import { decimals, money, parseMoney, shortDay } from '@/lib/format';
import { usePrefs } from '@/lib/session';
import { useTheme } from '@/theme';

interface Conversion { amount: number; from: string; to: string; converted: number; rate: number; rateDate: string; fetchedAt: string; stale: boolean; source: string }
const showRate = (r: number) => (r >= 100 ? r.toFixed(2) : r >= 1 ? r.toFixed(4) : r.toPrecision(4));

export default function CurrencyConverter() {
  const { homeCurrency } = usePrefs();
  const { c } = useTheme();
  const [from, setFrom] = useState(homeCurrency);
  const [to, setTo] = useState(homeCurrency === 'EUR' ? 'USD' : 'EUR');
  const [text, setText] = useState('100');
  const [amount, setAmount] = useState<number | null>(10000);
  useEffect(() => {
    const timer = setTimeout(() => setAmount(parseMoney(text, from)), 300);
    return () => clearTimeout(timer);
  }, [text, from]);
  // One request per pair: the amount is multiplied here with the same rounding as the server.
  const state = useCloud<Conversion>('convertCurrency', { amount: 10 ** decimals(from), from, to });
  const convert = (minor: number, rate: number) => Math.round(minor * rate * 10 ** (decimals(to) - decimals(from)));
  return (
    <Screen title="Currency converter" state={state}>
      <Field label={`Amount in ${from}`} keyboardType="decimal-pad" value={text} onChangeText={setText} error={amount === null && text.trim() ? 'Enter a number like 25 or 25.50.' : null} />
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}><CurrencyField label="From" value={from} onChange={setFrom} /></View>
        <View style={{ paddingBottom: 4 }}><IconButton icon="swap-horizontal" label="Swap currencies" color={c.greenText} onPress={() => { setFrom(to); setTo(from); }} /></View>
        <View style={{ flex: 1 }}><CurrencyField label="To" value={to} onChange={setTo} /></View>
      </View>
      <Chips options={['10', '50', '100', '500'].map((v) => ({ value: v, label: v }))} selected={[text]} onToggle={setText} />
      <Async state={state} loading="Getting the rate">
        {(d) => (
          <>
            <SignPanel>
              <T kind="strong" tone="onGreen">{amount === null ? 'Enter an amount' : `${money(amount, from)} is`}</T>
              <T kind="display" tone="onGreen" adjustsFontSizeToFit numberOfLines={1} accessibilityLiveRegion="polite">{amount === null ? '…' : money(convert(amount, d.rate), to)}</T>
              <T tone="onGreen">{`1 ${from} = ${showRate(d.rate)} ${to}`}</T>
            </SignPanel>
            <List>{[5, 20, 50, 200].map((n) => { const minor = n * 10 ** decimals(from); return <Row key={n} title={money(minor, from)} right={<T kind="strong">{money(convert(minor, d.rate), to)}</T>} />; })}</List>
            <DataNote source={`${d.source}, rate of ${shortDay(d.rateDate)}. Banks add their own fee`} at={d.fetchedAt} stale={d.stale} />
          </>
        )}
      </Async>
    </Screen>
  );
}
