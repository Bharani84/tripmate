import { Tabs } from 'expo-router';
import { C, F, ICON } from '../../theme';
import { Icon } from '../../ui/Icon';

const tab = (title: string, d: string) => ({
  title,
  tabBarIcon: ({ color }: { color: unknown }) => <Icon d={d} color={String(color ?? C.sub)} size={24} />,
});

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.sub,
        tabBarLabelStyle: { fontFamily: F.bold, fontSize: 11 },
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line, minHeight: 64 },
        tabBarItemStyle: { paddingVertical: 6 },
      }}>
      <Tabs.Screen name="index" options={tab('Home', ICON.home)} />
      <Tabs.Screen name="reminders" options={tab('Reminders', ICON.rem)} />
      <Tabs.Screen name="shopping" options={tab('Shopping', ICON.buy)} />
      <Tabs.Screen name="settings" options={tab('Settings', ICON.set)} />
    </Tabs>
  );
}
