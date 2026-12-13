/** Screen 24. Add (or change) an expense in any currency. */
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { CurrencyField, DateField } from '@/components/pickers';
import { ActionError, Async, goBack, Screen } from '@/components/screen';
import { Button, Chips, confirm, Field, Notice, T } from '@/components/ui';
import { EXPENSES } from '@/lib/catalog';
import { callCloud, useAction, useCloud } from '@/lib/cloud';
import { money, moneyInput, parseMoney, shortDay, today } from '@/lib/format';
import { usePrefs } from '@/lib/session';
import type { Budget, Expense, ExpenseCategory, Trip } from '@/lib/types';

/** What the amount is worth in the trip currency, while typing. */
function Preview({ amount, currency, trip, day }: { amount: number | null; currency: string; trip: Trip; day: string }) {
  const [text, setText] = useState('');
  useEffect(() => {
    if (amount === null || currency === trip.currency) return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const r = await callCloud<{ converted: number; rateDate: string }>('convertCurrency', { amount, from: currency, to: trip.currency, date: day });
        if (live) setText(`${money(r.converted, trip.currency)} with the rate of ${shortDay(r.rateDate)}`);
      } catch (e) { if (live) setText((e as Error).message); }
    }, 400);
    return () => { live = false; clearTimeout(timer); };
  }, [amount, currency, trip.currency, day]);
  return amount === null || currency === trip.currency || !text ? null : <Notice icon="swap-horizontal">{text}</Notice>;
}

function Form({ trip, existing }: { trip: Trip; existing?: Expense }) {
  const { homeCurrency } = usePrefs();
  const { busy, error, run } = useAction();
  const now = today();
  const [amount, setAmount] = useState(existing ? moneyInput(existing.amount, existing.currency) : '');
  const [currency, setCurrency] = useState(existing?.currency ?? trip.currency);
  const [category, setCategory] = useState<ExpenseCategory>(existing?.category ?? 'food');
  const [title, setTitle] = useState(existing?.title ?? '');
  const [spentOn, setSpentOn] = useState(existing?.spentOn ?? now);
  const [tried, setTried] = useState(false);
  const minor = parseMoney(amount, currency);
  const problems = { amount: minor ? null : 'Enter the amount, like 12.50.', title: title.trim() ? null : 'Write what it was.' };
  const submit = () => {
    setTried(true);
    if (problems.amount || problems.title) return;
    run('save', async () => {
      await callCloud<{ budget: Budget }>('saveExpense', { tripId: trip.id, ...(existing ? { expenseId: existing.id } : {}), amount: minor, currency, category, title: title.trim(), spentOn });
      goBack();
    });
  };
  const remove = async () => {
    if (await confirm('Delete this expense?', `${existing!.title}, ${money(existing!.amount, existing!.currency)}`, 'Delete', true)) {
      run('delete', async () => { await callCloud('deleteExpense', { tripId: trip.id, expenseId: existing!.id }); goBack(); });
    }
  };
  const quick = [...new Set([trip.currency, homeCurrency])];
  return (
    <Screen title={existing ? 'Change expense' : 'Add expense'} subtitle={trip.title} footer={<><ActionError error={error} /><Button label="Save expense" busy={busy === 'save'} disabled={busy === 'delete'} onPress={submit} /></>}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 3 }}><Field label="Amount" placeholder="0.00" keyboardType="decimal-pad" autoFocus={!existing} value={amount} onChangeText={setAmount} error={tried ? problems.amount : null} /></View>
        <View style={{ flex: 2 }}><CurrencyField label="Currency" value={currency} onChange={setCurrency} /></View>
      </View>
      {quick.length > 1 ? <Chips options={quick.map((q) => ({ value: q, label: q }))} selected={[currency]} onToggle={setCurrency} /> : null}
      <Preview amount={minor} currency={currency} trip={trip} day={spentOn} />
      <Field label="What was it?" placeholder="Dinner by the river" value={title} onChangeText={setTitle} error={tried ? problems.title : null} maxLength={100} />
      <Chips label="Category" options={EXPENSES} selected={[category]} onToggle={setCategory} />
      <DateField label="Paid on" value={spentOn} onChange={setSpentOn} max={now > trip.endDate ? now : trip.endDate} />
      {existing ? <Button kind="danger" icon="delete" label="Delete expense" busy={busy === 'delete'} disabled={busy === 'save'} onPress={remove} /> : <T kind="small" tone="muted">We store the original amount and the rate of that day, so past expenses do not change.</T>}
    </Screen>
  );
}
export default function ExpenseScreen() {
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId?: string }>();
  const state = useCloud<{ trip: Trip; expenses: Expense[] }>('listExpenses', { tripId: id });
  if (state.data) {
    const existing = expenseId ? state.data.expenses.find((e) => e.id === expenseId) : undefined;
    if (!expenseId || existing) return <Form key={expenseId ?? 'new'} trip={state.data.trip} existing={existing} />;
  }
  return <Screen title="Expense"><Async state={state}>{() => <T tone="muted">This expense was deleted.</T>}</Async></Screen>;
}
