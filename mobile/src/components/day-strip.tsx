import { useEffect, useRef } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { longDay, weekday } from '@/lib/format';
import { radius, useTheme } from '@/theme';
import { T } from './ui';

/** Days of a trip in one scrolling row. A dot marks wet days. */
export function DayStrip({ days, value, onChange, all }: { days: { date: string; wet?: boolean }[]; value: string | null; onChange: (date: string | null) => void; all?: boolean }) {
  const { c } = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  const index = days.findIndex((d) => d.date === value);
  useEffect(() => { if (index > 3) scroll.current?.scrollTo({ x: (index - 2) * 60, animated: false }); }, [index]);
  const box = (on: boolean) => ({ width: 52, minHeight: 60, borderRadius: radius.medium, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: on ? c.green : c.surface });
  return (
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -20 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
      {all ? <Pressable accessibilityRole="tab" accessibilityState={{ selected: value === null }} onPress={() => onChange(null)} style={box(value === null)}><T kind="strong" tone={value === null ? 'onGreen' : 'ink'}>All</T></Pressable> : null}
      {days.map((d) => {
        const on = d.date === value;
        return (
          <Pressable key={d.date} accessibilityRole="tab" accessibilityLabel={`${longDay(d.date)}${d.wet ? ', rain likely' : ''}`} accessibilityState={{ selected: on }} onPress={() => onChange(d.date)} style={box(on)}>
            <T kind="small" tone={on ? 'onGreen' : 'muted'}>{weekday(d.date)}</T>
            <T kind="heading" tone={on ? 'onGreen' : 'ink'}>{Number(d.date.slice(8))}</T>
            {d.wet ? <View style={{ position: 'absolute', bottom: 4, width: 8, height: 8, borderRadius: 4, backgroundColor: c.yellow, borderWidth: 1, borderColor: c.ink }} /> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
/** Today when the trip is running, otherwise the first day. */
export const firstDay = (trip: { status: string; today: string; startDate: string }) => (trip.status === 'active' ? trip.today : trip.startDate);
