/** Calendar, currency and time pickers. Plain React Native, so they work on every platform. */
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCloud } from '@/lib/cloud';
import { addDays, dayRange, daysBetween, longDay, MONTHS_LONG, plural, today } from '@/lib/format';
import type { Currency } from '@/lib/types';
import { radius, useTheme } from '@/theme';
import { Async } from './screen';
import { Button, Field, IconButton, PickerField, T } from './ui';

function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} />
      <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '85%', paddingBottom: Math.max(insets.bottom, 16), width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingTop: 10 }}>
          <T kind="heading" style={{ flex: 1 }}>{title}</T>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        {children}
      </View>
    </Modal>
  );
}

/** Month grid. Range mode: first tap = start, second = end. */
export function Calendar({ start, end, onChange, min, max, range = true }: { start: string | null; end: string | null; onChange: (start: string, end: string | null) => void; min?: string; max?: string; range?: boolean }) {
  const { c } = useTheme();
  const [month, setMonth] = useState((start ?? min ?? today()).slice(0, 7));
  const [year, m] = month.split('-').map(Number);
  const move = (n: number) => setMonth(new Date(Date.UTC(year, m - 1 + n, 1)).toISOString().slice(0, 7));
  const cells = useMemo(() => {
    const first = `${month}-01`;
    const blank = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7; // weeks start on Monday
    const count = new Date(Date.UTC(year, m, 0)).getUTCDate();
    return [...Array<null>(blank).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))];
  }, [month, year, m]);
  const tap = (day: string) => {
    if (!range) onChange(day, day);
    else if (!start || end || day < start) onChange(day, null);
    else onChange(start, day);
  };
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.large, padding: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="chevron-left" label="Previous month" onPress={() => move(-1)} disabled={!!min && month <= min.slice(0, 7)} />
        <T kind="strong" center style={{ flex: 1 }}>{`${MONTHS_LONG[m - 1]} ${year}`}</T>
        <IconButton icon="chevron-right" label="Next month" onPress={() => move(1)} disabled={!!max && month >= max.slice(0, 7)} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <T key={d} kind="small" tone="muted" center style={{ width: `${100 / 7}%` }}>{d}</T>)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((day, i) => {
          if (!day) return <View key={`b${i}`} style={{ width: `${100 / 7}%`, height: 44 }} />;
          const off = (!!min && day < min) || (!!max && day > max);
          const edge = day === start || day === end;
          const inside = !!start && !!end && day > start && day < end;
          const half = range && start && end && start !== end && edge;
          return (
            <Pressable key={day} disabled={off} onPress={() => tap(day)} accessibilityRole="button" accessibilityLabel={longDay(day)} accessibilityState={{ selected: edge || inside, disabled: off }}
              style={{ width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              {inside || half ? <View style={{ position: 'absolute', top: 3, bottom: 3, left: day === start ? '50%' : 0, right: day === end ? '50%' : 0, backgroundColor: c.greenSoft }} /> : null}
              <View style={{ width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: edge ? c.green : 'transparent' }}>
                <T kind={edge ? 'strong' : 'body'} style={{ color: edge ? '#FFFFFF' : off ? c.faint : c.ink, opacity: off ? 0.5 : 1 }}>{Number(day.slice(8))}</T>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function DateRangeField({ start, end, onChange, min, maxDays = 30, error }: { start: string | null; end: string | null; onChange: (s: string, e: string) => void; min?: string; maxDays?: number; error?: string | null }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<[string | null, string | null]>([start, end]);
  const [a, b] = draft;
  const length = a ? daysBetween(a, b ?? a) + 1 : 0;
  const tooLong = length > maxDays;
  return (
    <>
      <PickerField label="Dates" icon="calendar" error={error} placeholder="Choose first and last day" value={start && end ? `${dayRange(start, end)}, ${plural(daysBetween(start, end) + 1, 'day')}` : ''} onPress={() => { setDraft([start, end]); setOpen(true); }} />
      <Sheet open={open} title="When do you travel?" onClose={() => setOpen(false)}>
        <View style={{ padding: 20, gap: 14 }}>
          <Calendar start={a} end={b} min={min} onChange={(s, e) => setDraft([s, e])} />
          <T kind="small" tone={tooLong ? 'redText' : 'muted'} center>
            {!a ? 'Tap the first day.' : tooLong ? `Trips can be ${maxDays} days at most.` : !b ? `From ${longDay(a)}. Tap the last day, or save for one day.` : `${longDay(a)} to ${longDay(b)}, ${plural(length, 'day')}`}
          </T>
          <Button label="Use these dates" disabled={!a || tooLong} onPress={() => { if (a) { onChange(a, b ?? a); setOpen(false); } }} />
        </View>
      </Sheet>
    </>
  );
}
export function DateField({ label, value, onChange, min, max }: { label: string; value: string; onChange: (d: string) => void; min?: string; max?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickerField label={label} icon="calendar" value={longDay(value)} onPress={() => setOpen(true)} />
      <Sheet open={open} title={label} onClose={() => setOpen(false)}>
        <View style={{ padding: 20 }}><Calendar range={false} start={value} end={value} min={min} max={max} onChange={(d) => { onChange(d); setOpen(false); }} /></View>
      </Sheet>
    </>
  );
}

const COMMON = ['USD', 'EUR', 'GBP', 'BRL', 'JPY', 'CAD', 'MXN', 'CHF', 'AUD', 'CNY'];
export function CurrencyField({ label, value, onChange, offline }: { label: string; value: string; onChange: (code: string) => void; /** Before sign-in the full list is not available. */ offline?: boolean }) {
  const [open, setOpen] = useState(false);
  const pick = (code: string) => { onChange(code); setOpen(false); };
  return (
    <>
      <PickerField label={label} value={value} onPress={() => setOpen(true)} />
      <Sheet open={open} title={label} onClose={() => setOpen(false)}>
        {offline
          ? <FlatList data={COMMON} keyExtractor={(x) => x} contentContainerStyle={{ padding: 20 }} renderItem={({ item }) => <CurrencyRow code={item} on={item === value} onPress={() => pick(item)} />} />
          : <CurrencyList value={value} onPick={pick} />}
      </Sheet>
    </>
  );
}
function CurrencyRow({ code, name, on, onPress }: { code: string; name?: string; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name ? `${code}, ${name}` : code} accessibilityState={{ selected: on }} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 14, paddingHorizontal: 12, borderRadius: 10, backgroundColor: on ? c.greenSoft : 'transparent', opacity: pressed ? 0.6 : 1 })}>
      <T kind="strong" style={{ width: 48 }}>{code}</T>
      {name ? <T tone="muted" style={{ flex: 1 }} numberOfLines={1}>{name}</T> : null}
    </Pressable>
  );
}
function CurrencyList({ value, onPick }: { value: string; onPick: (code: string) => void }) {
  const state = useCloud<{ currencies: Currency[] }>('getCurrencies');
  const [text, setText] = useState('');
  return (
    <View style={{ flexShrink: 1, minHeight: 420 }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 6 }}><Field label="Search" placeholder="Code or name" value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="none" /></View>
      <Async state={state} loading="Loading currencies">
        {({ currencies }) => {
          const q = text.trim().toLowerCase();
          const rank = (x: Currency) => { const i = COMMON.indexOf(x.code); return i < 0 ? 99 : i; };
          const list = currencies.filter((x) => !q || x.code.toLowerCase().includes(q) || x.name.toLowerCase().includes(q)).sort((a, b) => rank(a) - rank(b) || a.code.localeCompare(b.code));
          return <FlatList data={list} keyExtractor={(x) => x.code} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20 }} ListEmptyComponent={<T tone="muted">No currency matches.</T>} renderItem={({ item }) => <CurrencyRow code={item.code} name={item.name} on={item.code === value} onPress={() => onPick(item.code)} />} />;
        }}
      </Async>
    </View>
  );
}

/** Steps of 15 minutes. */
export function TimeField({ label, value, onChange, min = '00:00', max = '23:45' }: { label: string; value: string; onChange: (v: string) => void; min?: string; max?: string }) {
  const minutes = +value.slice(0, 2) * 60 + +value.slice(3);
  const at = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  const down = at(Math.max(0, (Math.ceil(minutes / 15) - 1) * 15));
  const up = at(Math.min(1425, (Math.floor(minutes / 15) + 1) * 15));
  return <Stepper label={label} value={value} onDown={() => onChange(down)} onUp={() => onChange(up)} downDisabled={value <= min} upDisabled={value >= max} />;
}
export function Stepper({ label, value, onDown, onUp, downDisabled, upDisabled }: { label: string; value: string; onDown: () => void; onUp: () => void; downDisabled?: boolean; upDisabled?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6, flex: 1 }}>
      <T kind="label">{label}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.medium, borderWidth: 1.5, borderColor: c.line, minHeight: 52 }}>
        <IconButton icon="minus" label={`${label}: less`} onPress={onDown} disabled={downDisabled} />
        <T kind="strong" center style={{ flex: 1 }} accessibilityLabel={`${label} ${value}`} numberOfLines={1}>{value}</T>
        <IconButton icon="plus" label={`${label}: more`} onPress={onUp} disabled={upDisabled} />
      </View>
    </View>
  );
}
