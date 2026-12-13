/** Screen 25. Expense history with filters. */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Async, Empty, Screen } from '@/components/screen';
import { Button, Chips, List, Row, Section, T } from '@/components/ui';
import { expense, EXPENSES } from '@/lib/catalog';
import { useCloud } from '@/lib/cloud';
import { longDay, money, plural } from '@/lib/format';
import type { Expense, Trip } from '@/lib/types';

export default function ExpenseHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useCloud<{ trip: Trip; expenses: Expense[]; people: { id: string; name: string }[] }>('listExpenses', { tripId: id });
  const [category, setCategory] = useState<string | null>(null);
  const [person, setPerson] = useState<string | null>(null);
  const canEdit = !!state.data && state.data.trip.role !== 'viewer';
  return (
    <Screen title="Expenses" subtitle={state.data?.trip.title} state={state} footer={canEdit ? <Button icon="plus" label="Add expense" onPress={() => router.push(`/trip/${id}/expense`)} /> : undefined}>
      <Async state={state}>
        {({ trip, expenses, people }) => {
          if (!expenses.length) return <Empty icon="receipt-text-outline" title="No expenses yet" text="They are listed here by day." />;
          const list = expenses.filter((e) => (!category || e.category === category) && (!person || e.creatorId === person));
          const days = [...new Set(list.map((e) => e.spentOn))];
          const total = list.reduce((s, e) => s + e.convertedAmount, 0);
          return (
            <>
              <Chips options={EXPENSES.filter((x) => expenses.some((e) => e.category === x.value))} selected={category ? [category as Expense['category']] : []} onToggle={(v) => setCategory(v === category ? null : v)} />
              {people.length > 1 ? <Chips label="Paid by" options={people.map((p) => ({ value: p.id, label: p.name }))} selected={person ? [person] : []} onToggle={(v) => setPerson(v === person ? null : v)} /> : null}
              <T kind="strong">{`${plural(list.length, 'expense')}, ${money(total, trip.currency)}`}</T>
              {!list.length ? <Empty icon="filter-off-outline" title="Nothing matches these filters" /> : null}
              {days.map((day) => (
                <Section key={day} title={longDay(day)}>
                  <List>
                    {list.filter((e) => e.spentOn === day).map((e) => (
                      <Row key={e.id} icon={expense(e.category).icon} iconColor="green" title={e.title}
                        subtitle={[people.length > 1 ? e.creatorName : '', e.currency !== trip.currency ? `${money(e.amount, e.currency)} at ${Number(e.rate.toPrecision(5))}` : expense(e.category).label].filter(Boolean).join(', ')}
                        right={<T kind="strong">{money(e.convertedAmount, trip.currency)}</T>}
                        onPress={e.canEdit ? () => router.push({ pathname: '/trip/[id]/expense', params: { id, expenseId: e.id } }) : undefined} />
                    ))}
                  </List>
                </Section>
              ))}
            </>
          );
        }}
      </Async>
    </Screen>
  );
}
