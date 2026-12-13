/** Fields shared by "create trip" and "edit trip". */
import { View } from 'react-native';

import { INTERESTS, PACES } from '@/lib/catalog';
import { parseMoney } from '@/lib/format';
import type { Interest, Pace } from '@/lib/types';
import { CurrencyField, DateRangeField } from './pickers';
import { Chips, Field, Segments, T } from './ui';

export interface TripForm { title: string; start: string | null; end: string | null; budget: string; currency: string; interests: Interest[]; pace: Pace; notes: string }

export function checkTrip(f: TripForm) {
  return {
    dates: f.start && f.end ? null : 'Choose the dates.',
    budget: !f.budget.trim() || parseMoney(f.budget, f.currency) !== null ? null : 'Enter an amount like 1200 or 1200.50.',
  };
}
export const tripParams = (f: TripForm) => ({
  title: f.title.trim(), startDate: f.start, endDate: f.end, budget: parseMoney(f.budget, f.currency) ?? 0, currency: f.currency,
  interests: f.interests, pace: f.pace, notes: f.notes.trim(),
});
export function PaceField({ value, onChange }: { value: Pace; onChange: (p: Pace) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Segments label="Pace" options={PACES} value={value} onChange={onChange} />
      <T kind="small" tone="muted">{PACES.find((p) => p.value === value)?.hint}</T>
    </View>
  );
}
export function InterestsField({ value, onChange, label = 'Interests' }: { value: Interest[]; onChange: (v: Interest[]) => void; label?: string }) {
  return <Chips label={label} options={INTERESTS} selected={value} onToggle={(i) => onChange(value.includes(i) ? value.filter((x) => x !== i) : [...value, i])} />;
}
export function TripFields({ form, set, tried, minDate, titleHint }: { form: TripForm; set: (c: Partial<TripForm>) => void; tried: boolean; minDate?: string; titleHint: string }) {
  const problems = checkTrip(form);
  return (
    <>
      <DateRangeField start={form.start} end={form.end} min={minDate} onChange={(start, end) => set({ start, end })} error={tried ? problems.dates : null} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 3 }}><Field label="Budget" placeholder="Optional" keyboardType="decimal-pad" value={form.budget} onChangeText={(budget) => set({ budget })} error={tried ? problems.budget : null} /></View>
        <View style={{ flex: 2 }}><CurrencyField label="Currency" value={form.currency} onChange={(currency) => set({ currency })} /></View>
      </View>
      <InterestsField value={form.interests} onChange={(interests) => set({ interests })} />
      <PaceField value={form.pace} onChange={(pace) => set({ pace })} />
      <Field label="Trip name" placeholder={titleHint} value={form.title} onChangeText={(title) => set({ title })} maxLength={80} />
      <Field label="Notes" placeholder="Flight numbers, hotel address..." multiline value={form.notes} onChangeText={(notes) => set({ notes })} maxLength={2000} />
    </>
  );
}
