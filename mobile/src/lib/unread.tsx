/** Number on the Alerts tab. Read once at start, then kept current by Home, Alerts and arriving messages. */
import * as Notifications from 'expo-notifications';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { callCloud } from './cloud';

const UnreadContext = createContext<{ unread: number; setUnread: (n: number) => void }>({ unread: 0, setUnread: () => {} });
export function UnreadProvider({ children }: { children: ReactNode }) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    const load = () => { callCloud<{ unread: number }>('listNotifications').then((r) => setUnread(r.unread)).catch(() => {}); };
    load();
    if (Platform.OS === 'web') return;
    const listener = Notifications.addNotificationReceivedListener(load);
    return () => listener.remove();
  }, []);
  return <UnreadContext value={useMemo(() => ({ unread, setUnread }), [unread])}>{children}</UnreadContext>;
}
export const useUnread = () => use(UnreadContext);
