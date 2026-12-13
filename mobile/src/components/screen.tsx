/** Page frame and the states every data screen needs. */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IconName } from '@/lib/catalog';
import type { AppError, CloudState } from '@/lib/cloud';
import { ago } from '@/lib/format';
import { useTheme } from '@/theme';
import { Button, Icon, IconButton, Notice, T } from './ui';

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function Screen({ title, subtitle, back = true, right, footer, hero, children, state, scroll = true, padded = true }: {
  title?: string; subtitle?: string; back?: boolean; right?: ReactNode; footer?: ReactNode; hero?: ReactNode; children?: ReactNode;
  /** Adds pull to refresh and the offline note. */
  state?: Pick<CloudState<unknown>, 'refreshing' | 'refresh' | 'savedAt'>; scroll?: boolean; padded?: boolean;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const body = (
    <>
      {state?.savedAt ? <Notice tone="yellow" icon="wifi-off" action={{ label: 'Retry', onPress: state.refresh }}>{`You are offline. Saved ${ago(state.savedAt)}.`}</Notice> : null}
      {children}
    </>
  );
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      {title !== undefined ? (
        <View style={{ paddingTop: insets.top + 6, paddingHorizontal: back ? 8 : 20, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.bg, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          {back ? <IconButton icon="arrow-left" label="Back" onPress={goBack} /> : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <T kind={back ? 'heading' : 'title'} numberOfLines={1} accessibilityRole="header">{title}</T>
            {subtitle ? <T kind="small" tone="muted" numberOfLines={1}>{subtitle}</T> : null}
          </View>
          {right}
        </View>
      ) : null}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: (footer ? 20 : 32) + (footer ? 0 : insets.bottom) }}
          refreshControl={state ? <RefreshControl refreshing={state.refreshing} onRefresh={state.refresh} tintColor={c.green} colors={[c.green]} /> : undefined}>
          {hero}
          <View style={{ width: '100%', maxWidth: 720, alignSelf: 'center', flexGrow: 1, gap: 22, padding: padded ? 20 : 0, paddingTop: padded ? (title !== undefined ? 8 : 20) : 0 }}>{body}</View>
        </ScrollView>
      ) : <View style={{ flex: 1 }}>{body}</View>}
      {footer ? (
        <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 14), gap: 10, backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.line }}>
          <View style={{ width: '100%', maxWidth: 680, alignSelf: 'center', gap: 10 }}>{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Loading({ text = 'Loading' }: { text?: string }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={text} style={{ flexGrow: 1, minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 }}>
      <ActivityIndicator size="large" color={c.green} />
      <T kind="small" tone="muted" center>{text}</T>
    </View>
  );
}
export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: { label: string; onPress: () => void } }) {
  const { c } = useTheme();
  return (
    <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 36, paddingHorizontal: 16 }}>
      <Icon name={icon} size={46} color={c.greenText} />
      <T kind="heading" center>{title}</T>
      {text ? <T tone="muted" center style={{ maxWidth: 340 }}>{text}</T> : null}
      {action ? <Button label={action.label} onPress={action.onPress} style={{ marginTop: 8, alignSelf: 'center' }} /> : null}
    </View>
  );
}
export function ErrorState({ error, retry, busy }: { error: AppError; retry: () => void; busy?: boolean }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="alert" style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 36, paddingHorizontal: 16 }}>
      <Icon name={error.offline ? 'wifi-off' : 'road-variant'} size={46} color={c.redText} />
      <T kind="heading" center>{error.offline ? 'No connection' : 'This did not load'}</T>
      <T tone="muted" center style={{ maxWidth: 340 }}>{error.message}</T>
      <Button label="Try again" icon="refresh" busy={busy} onPress={retry} style={{ marginTop: 8, alignSelf: 'center' }} />
    </View>
  );
}
/** Loading, error, or the content. */
export function Async<D>({ state, loading, children }: { state: CloudState<D>; loading?: string; children: (data: D) => ReactNode }) {
  if (state.data !== null) return <>{children(state.data)}</>;
  if (state.error) return <ErrorState error={state.error} retry={state.refresh} busy={state.refreshing} />;
  return <Loading text={loading} />;
}
/** Where data came from and how old it is. */
export function DataNote({ source, at, stale }: { source: string; at?: string | null; stale?: boolean }) {
  return <T kind="small" tone="muted">{`${source}${at ? `. Updated ${ago(at)}` : ''}${stale ? '. The service is not answering, so this is an older copy.' : ''}`}</T>;
}
export const ActionError = ({ error }: { error: AppError | null }) => (error ? <Notice tone="red">{error.message}</Notice> : null);
