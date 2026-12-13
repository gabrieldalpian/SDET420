/** Screen 23. Budget dashboard. */
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Async, Empty, Screen } from '@/components/screen';
import { Bar, Button, Card, IconButton, List, Notice, Pictogram, Row, Section, T } from '@/components/ui';
import { EXPENSES } from '@/lib/catalog';
import { useCloud } from '@/lib/cloud';
import { money, plural } from '@/lib/format';
import type { Budget, Trip } from '@/lib/types';
import { useTheme } from '@/theme';

export default function BudgetDashboard() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const state = useCloud<{ trip: Trip; budget: Budget }>('calculateTripBudget', { tripId: id });
  const canEdit = !!state.data && state.data.trip.role !== 'viewer';
  return (
    <Screen title="Budget" subtitle={state.data?.trip.title} state={state} right={<IconButton icon="swap-horizontal-circle-outline" label="Currency converter" onPress={() => router.push('/currency')} />}
      footer={canEdit ? <Button icon="plus" label="Add expense" onPress={() => router.push(`/trip/${id}/expense`)} /> : undefined}>
      <Async state={state} loading="Adding up expenses">
        {({ trip, budget: b }) => {
          const percent = b.budget ? Math.round((b.spent / b.budget) * 100) : null;
          const categories = EXPENSES.filter((e) => b.byCategory[e.value]).sort((x, y) => b.byCategory[y.value]! - b.byCategory[x.value]!);
          const most = Math.max(1, ...Object.values(b.byCategory));
          const color = b.remaining < 0 ? c.red : b.warning ? c.yellow : c.green;
          const daysLeft = trip.status === 'active' ? Math.max(1, trip.days - Math.max(0, -trip.daysUntil)) : trip.days;
          return (
            <>
              <Card>
                {b.budget ? (
                  <>
                    <View><T kind="display" adjustsFontSizeToFit numberOfLines={1}>{money(Math.abs(b.remaining), b.currency)}</T><T tone="muted">{b.remaining >= 0 ? `left of ${money(b.budget, b.currency)}` : `over the budget of ${money(b.budget, b.currency)}`}</T></View>
                    <Bar value={b.spent} max={b.budget} color={color} height={16} />
                    <T kind="small" tone="muted">{`${money(b.spent, b.currency)} spent, ${percent}% of the budget`}</T>
                    {trip.status !== 'past' && b.remaining > 0 ? <T kind="small">{`That is ${money(Math.floor(b.remaining / daysLeft), b.currency)} a day for ${plural(daysLeft, 'day')}.`}</T> : null}
                  </>
                ) : (
                  <>
                    <View><T kind="display">{money(b.spent, b.currency)}</T><T tone="muted">spent so far</T></View>
                    {trip.role === 'owner' ? <Button kind="secondary" label="Set a budget" onPress={() => router.push(`/trip/${id}/edit`)} /> : null}
                  </>
                )}
              </Card>
              {b.warning ? <Notice tone={b.warning.over ? 'red' : 'yellow'}>{b.warning.over ? 'You have spent more than planned.' : `You passed ${b.warningPercent}% of the budget. Everyone in the trip was told once.`}</Notice> : null}
              {b.count === 0 ? <Empty icon="receipt-text-outline" title="No expenses yet" text={canEdit ? 'Add the first one in any currency. We convert it for you.' : 'Expenses appear here when someone adds them.'} /> : (
                <>
                  <Section title="By category" action={{ label: 'All expenses', onPress: () => router.push(`/trip/${id}/expenses`) }}>
                    <Card style={{ gap: 16 }}>
                      {categories.map((e) => {
                        const value = b.byCategory[e.value]!;
                        return (
                          <View key={e.value} accessible accessibilityLabel={`${e.label}: ${money(value, b.currency)}, ${Math.round((value / b.spent) * 100)}%`} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                            <Pictogram icon={e.icon} size={36} />
                            <View style={{ flex: 1, gap: 5 }}>
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><T kind="label">{e.label}</T><T kind="label">{`${money(value, b.currency)}, ${Math.round((value / b.spent) * 100)}%`}</T></View>
                              <Bar value={value} max={most} />
                            </View>
                          </View>
                        );
                      })}
                    </Card>
                  </Section>
                  {b.byPerson.length > 1 ? <Section title="Who paid"><List>{b.byPerson.sort((x, y) => y.value - x.value).map((p) => <Row key={p.id} icon="account" title={p.name} right={<T kind="strong">{money(p.value, b.currency)}</T>} />)}</List></Section> : null}
                </>
              )}
            </>
          );
        }}
      </Async>
    </Screen>
  );
}
