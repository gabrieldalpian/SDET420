/** Basic building blocks. */
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';

import type { IconName } from '@/lib/catalog';
import { font, makeStyles, radius, useTheme, type Colors } from '@/theme';

// ---- Text ------------------------------------------------------------------------------------
const type = StyleSheet.create({
  display: { fontFamily: font.heavy, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  title: { fontFamily: font.heavy, fontSize: 25, lineHeight: 31, letterSpacing: -0.3 },
  heading: { fontFamily: font.bold, fontSize: 18, lineHeight: 24 },
  strong: { fontFamily: font.bold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: font.medium, fontSize: 14, lineHeight: 19 },
});
export type TextKind = keyof typeof type;
type Tone = 'ink' | 'muted' | 'faint' | 'greenText' | 'brownText' | 'redText' | 'yellowText' | 'onGreen';
export function T({ kind = 'body', tone = 'ink', center, style, ...props }: TextProps & { kind?: TextKind; tone?: Tone; center?: boolean }) {
  const { c } = useTheme();
  return <Text maxFontSizeMultiplier={1.6} {...props} style={[type[kind], { color: c[tone] as string }, center && { textAlign: 'center' }, style]} />;
}

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const { c } = useTheme();
  return <MaterialCommunityIcons name={name} size={size} color={color ?? c.ink} accessibilityElementsHidden importantForAccessibility="no" />;
}

/** Square sign with a pictogram. Brown = sights, green = trips, yellow = warnings. */
export type SignColor = 'green' | 'brown' | 'yellow' | 'red' | 'plain';
export function signColors(c: Colors, color: SignColor) {
  if (color === 'plain') return { bg: c.sunken, fg: c.ink };
  if (color === 'yellow') return { bg: c.yellow, fg: c.onYellow };
  return { bg: c[color], fg: '#FFFFFF' };
}
export function Pictogram({ icon, color = 'green', size = 42 }: { icon: IconName; color?: SignColor; size?: number }) {
  const { c } = useTheme();
  const { bg, fg } = signColors(c, color);
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size * 0.58} color={fg} />
    </View>
  );
}

// ---- Buttons ---------------------------------------------------------------------------------
const useButton = makeStyles((c) => ({
  base: { minHeight: 52, borderRadius: radius.medium, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primary: { backgroundColor: c.green },
  secondary: { backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.green },
  danger: { backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.red },
  quiet: { backgroundColor: 'transparent', minHeight: 44 },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.45 },
}));
export function Button({ label, onPress, kind = 'primary', icon, busy, disabled, style }: {
  label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'quiet'; icon?: IconName; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const s = useButton();
  const { c } = useTheme();
  const color = kind === 'primary' ? c.onGreen : kind === 'danger' ? c.redText : c.greenText;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [s.base, s[kind], pressed && s.pressed, disabled && !busy && s.disabled, style]}>
      {busy ? <ActivityIndicator color={color} /> : icon ? <Icon name={icon} size={20} color={color} /> : null}
      <Text maxFontSizeMultiplier={1.4} style={[type.strong, { color, flexShrink: 1, textAlign: 'center' }]}>{label}</Text>
    </Pressable>
  );
}
export function IconButton({ icon, label, onPress, color, disabled, filled }: { icon: IconName; label: string; onPress: () => void; color?: string; disabled?: boolean; filled?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} hitSlop={4}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : pressed ? 0.6 : 1, backgroundColor: filled ? c.surface : 'transparent' })}>
      <Icon name={icon} size={24} color={color ?? c.ink} />
    </Pressable>
  );
}

// ---- Fields ----------------------------------------------------------------------------------
const useField = makeStyles((c) => ({
  box: { minHeight: 52, borderRadius: radius.medium, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10 },
  focus: { borderColor: c.green },
  error: { borderColor: c.red },
  input: { flex: 1, minWidth: 0, alignSelf: 'stretch', color: c.ink, fontFamily: font.regular, fontSize: 17, paddingVertical: 12, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null) },
}));
export function Field({ label, error, hint, icon, right, style, multiline, ...input }: TextInputProps & { label: string; error?: string | null; hint?: string; icon?: IconName; right?: ReactNode }) {
  const s = useField();
  const { c } = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ gap: 6 }, style as ViewStyle]}>
      <T kind="label">{label}</T>
      <View style={[s.box, focus && s.focus, !!error && s.error, multiline && { minHeight: 96 }]}>
        {icon ? <Icon name={icon} size={20} color={c.muted} /> : null}
        <TextInput
          accessibilityLabel={label} placeholderTextColor={c.faint} maxFontSizeMultiplier={1.4} selectionColor={c.green} multiline={multiline} {...input}
          onFocus={(e) => { setFocus(true); input.onFocus?.(e); }} onBlur={(e) => { setFocus(false); input.onBlur?.(e); }}
          style={[s.input, multiline && { textAlignVertical: 'top' }]}
        />
        {right}
      </View>
      {error ? <T kind="small" tone="redText" accessibilityLiveRegion="polite">{error}</T> : hint ? <T kind="small" tone="muted">{hint}</T> : null}
    </View>
  );
}
/** Looks like a field, opens something. */
export function PickerField({ label, value, placeholder, icon = 'chevron-down', onPress, error }: { label: string; value?: string; placeholder?: string; icon?: IconName; onPress: () => void; error?: string | null }) {
  const s = useField();
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <T kind="label">{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value || placeholder || 'not set'}`} onPress={onPress} style={({ pressed }) => [s.box, !!error && s.error, pressed && { opacity: 0.7 }]}>
        <T style={{ flex: 1, fontSize: 17 }} tone={value ? 'ink' : 'faint'} numberOfLines={1}>{value || placeholder}</T>
        <Icon name={icon} size={20} color={c.muted} />
      </Pressable>
      {error ? <T kind="small" tone="redText">{error}</T> : null}
    </View>
  );
}
export function Toggle({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, opacity: disabled ? 0.5 : 1 }}>
      <View style={{ flex: 1 }}>
        <T kind="strong">{label}</T>
        {hint ? <T kind="small" tone="muted">{hint}</T> : null}
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled} trackColor={{ true: c.green, false: c.line }} thumbColor="#FFFFFF" ios_backgroundColor={c.line} {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } : null)} />
    </View>
  );
}

// ---- Chips -----------------------------------------------------------------------------------
export interface ChipOption<V extends string> { value: V; label: string; icon?: IconName; count?: number }
export function Chips<V extends string>({ options, selected, onToggle, label, color = 'green' }: {
  options: ChipOption<V>[]; selected: V[]; onToggle: (value: V) => void; label?: string; color?: 'green' | 'brown';
}) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {label ? <T kind="label">{label}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => {
          const on = selected.includes(o.value);
          const fg = on ? '#FFFFFF' : c.ink;
          return (
            <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={o.label} onPress={() => onToggle(o.value)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 13, borderRadius: 20, borderWidth: 1.5, borderColor: on ? c[color] : c.line, backgroundColor: on ? c[color] : c.surface, opacity: pressed ? 0.7 : 1 })}>
              {o.icon ? <Icon name={o.icon} size={17} color={fg} /> : null}
              <T kind="label" style={{ color: fg }}>{o.label}</T>
              {o.count !== undefined ? <T kind="small" style={{ color: on ? '#FFFFFF' : c.muted }}>{o.count}</T> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
/** Two or three exclusive options in one bar. */
export function Segments<V extends string>({ options, value, onChange, label }: { options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; label?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {label ? <T kind="label">{label}</T> : null}
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.sunken, borderRadius: radius.medium, padding: 4, gap: 4 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)}
              style={{ flex: 1, minHeight: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, backgroundColor: on ? c.surface : 'transparent' }}>
              <T kind="label" tone={on ? 'ink' : 'muted'} numberOfLines={1}>{o.label}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ---- Containers ------------------------------------------------------------------------------
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[{ backgroundColor: c.surface, borderRadius: radius.large, padding: 16, gap: 10 }, style]}>{children}</View>;
}
export function Section({ title, action, children }: { title: string; action?: { label: string; onPress: () => void }; children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 }}>
        <T kind="heading" accessibilityRole="header" style={{ flex: 1 }}>{title}</T>
        {action ? <Pressable accessibilityRole="button" onPress={action.onPress} hitSlop={12}><T kind="label" tone="greenText">{action.label}</T></Pressable> : null}
      </View>
      {children}
    </View>
  );
}
export function Row({ icon, iconColor = 'plain', title, subtitle, right, onPress, left, titleLines = 2, muted }: {
  icon?: IconName; iconColor?: SignColor; title: string; subtitle?: string; right?: ReactNode; onPress?: () => void; left?: ReactNode; titleLines?: number; muted?: boolean;
}) {
  const { c } = useTheme();
  const content = (
    <>
      {left ?? (icon ? <Pictogram icon={icon} color={iconColor} /> : null)}
      <View style={{ flex: 1, minWidth: 0, opacity: muted ? 0.65 : 1 }}>
        <T kind="strong" numberOfLines={titleLines}>{title}</T>
        {subtitle ? <T kind="small" tone="muted" numberOfLines={3}>{subtitle}</T> : null}
      </View>
      {right !== undefined ? right : onPress ? <Icon name="chevron-right" size={22} color={c.faint} /> : null}
    </>
  );
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingVertical: 10, minHeight: 60 };
  if (!onPress) return <View style={style}>{content}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')} onPress={onPress} style={({ pressed }) => [style, pressed && { opacity: 0.6 }]}>{content}</Pressable>;
}
/** Rows in one card with lines between them. */
export function List({ children }: { children: ReactNode[] | ReactNode }) {
  const { c } = useTheme();
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.large, paddingHorizontal: 16, paddingVertical: 4 }}>
      {items.map((child, i) => <View key={i} style={i ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line } : null}>{child}</View>)}
    </View>
  );
}
export function Photo({ uri, style, icon = 'image-outline', label }: { uri?: string; style?: StyleProp<ViewStyle>; icon?: IconName; label?: string }) {
  const { c } = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View style={[{ backgroundColor: c.brownSoft, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}>
      {uri && failed !== uri
        ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={180} onError={() => setFailed(uri)} accessibilityLabel={label} />
        : <Icon name={icon} size={30} color={c.brownText} />}
    </View>
  );
}
/** One hue, one scale. The number is always written next to it. */
export function Bar({ value, max, color, height = 10 }: { value: number; max: number; color?: string; height?: number }) {
  const { c } = useTheme();
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: c.sunken, overflow: 'hidden' }}>
      <View style={{ width: `${share * 100}%`, height, borderRadius: height / 2, backgroundColor: color ?? c.green, minWidth: value > 0 ? 4 : 0 }} />
    </View>
  );
}
export function Notice({ tone = 'green', icon, children, action }: { tone?: 'green' | 'yellow' | 'red'; icon?: IconName; children: ReactNode; action?: { label: string; onPress: () => void } }) {
  const { c } = useTheme();
  const bg = { green: c.greenSoft, yellow: c.yellowSoft, red: c.redSoft }[tone];
  const fg = { green: c.greenText, yellow: c.yellowText, red: c.redText }[tone];
  return (
    <View accessibilityLiveRegion="polite" style={{ backgroundColor: bg, borderRadius: radius.medium, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <Icon name={icon ?? (tone === 'green' ? 'check-circle' : tone === 'red' ? 'alert-circle' : 'alert')} size={20} color={fg} />
      <T kind="small" style={{ color: fg, flex: 1 }}>{children}</T>
      {action ? <Pressable accessibilityRole="button" hitSlop={12} onPress={action.onPress}><T kind="label" style={{ color: fg, textDecorationLine: 'underline' }}>{action.label}</T></Pressable> : null}
    </View>
  );
}

/** Yes/no question that also works in the browser. */
export function confirm(title: string, message: string, yes: string, destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
    { text: yes, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
  ], { cancelable: true, onDismiss: () => resolve(false) }));
}
