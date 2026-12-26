import { Tabs } from 'expo-router';

/** One destination: the company list. The company's own bar is drawn at the root (`AppTabBar`). */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarStyle: { display: 'none' }, animation: 'none' }}
    >
      <Tabs.Screen name="index" />
    </Tabs>
  );
}
