import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui';
import type { IconName } from '@/lib/catalog';
import { UnreadProvider, useUnread } from '@/lib/unread';
import { font, useTheme } from '@/theme';

const TABS: { name: string; title: string; icon: IconName; active: IconName }[] = [
  { name: 'home', title: 'Home', icon: 'home-outline', active: 'home' }, { name: 'explore', title: 'Explore', icon: 'compass-outline', active: 'compass' },
  { name: 'trips', title: 'Trips', icon: 'bag-suitcase-outline', active: 'bag-suitcase' }, { name: 'alerts', title: 'Alerts', icon: 'bell-outline', active: 'bell' },
  { name: 'profile', title: 'Profile', icon: 'account-outline', active: 'account' },
];
function TabBar() {
  const { c } = useTheme();
  const { unread } = useUnread();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: c.greenText, tabBarInactiveTintColor: c.muted, tabBarLabelStyle: { fontFamily: font.medium, fontSize: 12 },
      tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, height: 60 + bottom, paddingTop: 4 }, sceneStyle: { backgroundColor: c.bg }, tabBarBadgeStyle: { backgroundColor: c.red, color: '#FFFFFF', fontFamily: font.bold, fontSize: 11 },
    }}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{
          title: t.title, tabBarIcon: ({ color, focused }) => <Icon name={focused ? t.active : t.icon} size={25} color={color as string} />,
          tabBarBadge: t.name === 'alerts' && unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
        }} />
      ))}
    </Tabs>
  );
}
export default function TabsLayout() {
  return <UnreadProvider><TabBar /></UnreadProvider>;
}
