/** Screen 28. Notification center. */
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';

import { ActionError, Async, Empty, Screen } from '@/components/screen';
import { Button, List, Pictogram, T } from '@/components/ui';
import { ALERTS } from '@/lib/catalog';
import { callCloud, useAction, useCloud } from '@/lib/cloud';
import { ago } from '@/lib/format';
import type { AppNotification } from '@/lib/types';
import { useUnread } from '@/lib/unread';
import { useTheme } from '@/theme';

interface Data { notifications: AppNotification[]; unread: number }
export default function Alerts() {
  const { c } = useTheme();
  const state = useCloud<Data>('listNotifications');
  const { setUnread } = useUnread();
  const { busy, error, run } = useAction();
  const unread = state.data?.unread;
  useEffect(() => { if (unread !== undefined) setUnread(unread); }, [unread, setUnread]);
  const mark = (d: Data, ids: string[] | null) => {
    const changed = d.notifications.filter((n) => !n.read && (!ids || ids.includes(n.id))).length;
    state.setData({ notifications: d.notifications.map((n) => (!ids || ids.includes(n.id) ? { ...n, read: true } : n)), unread: ids ? d.unread - changed : 0 });
    return callCloud('markNotificationsRead', ids ? { ids } : { all: true });
  };
  const open = (d: Data, n: AppNotification) => {
    if (!n.read) mark(d, [n.id]).catch(() => {});
    if (n.route !== '/alerts') router.push(n.route as never);
  };
  return (
    <Screen title="Alerts" back={false} state={state}>
      <Async state={state}>
        {(d) => d.notifications.length ? (
          <>
            {d.unread ? <Button kind="secondary" icon="check-all" label={`Mark ${d.unread} as read`} busy={!!busy} onPress={() => run('all', () => mark(d, null))} /> : null}
            <ActionError error={error} />
            <List>
              {d.notifications.map((n) => (
                <Pressable key={n.id} accessibilityRole="button" accessibilityLabel={`${n.read ? '' : 'Unread. '}${n.title}. ${n.message}`} onPress={() => open(d, n)} style={({ pressed }) => ({ flexDirection: 'row', gap: 12, paddingVertical: 14, opacity: pressed ? 0.6 : 1 })}>
                  <Pictogram icon={ALERTS[n.type]?.icon ?? 'bell'} color={['weather_alert', 'budget_warning'].includes(n.type) ? 'yellow' : 'green'} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                      <T kind={n.read ? 'body' : 'strong'} style={{ flex: 1 }}>{n.title}</T>
                      {!n.read ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.red }} /> : null}
                    </View>
                    <T kind="small" tone="muted">{n.message}</T>
                    <T kind="small" tone="faint">{ago(n.createdAt)}</T>
                  </View>
                </Pressable>
              ))}
            </List>
          </>
        ) : <Empty icon="bell-outline" title="No alerts yet" text="Trip reminders, weather, budget and invitations show up here." />}
      </Async>
    </Screen>
  );
}
