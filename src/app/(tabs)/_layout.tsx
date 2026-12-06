import { StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { NowPlayingBar } from '@/components/audio/NowPlayingBar';
import { TabBar, useTabBarTop } from '@/components/navigation/TabBar';
import { spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

export const unstable_settings = { anchor: 'home' };

export default function TabsLayout() {
  const { colors } = useAppTheme();
  const tabTop = useTabBarTop();
  return (
    <View style={[styles.root, { backgroundColor: colors.backgroundSolid }]}>
      <Tabs
        backBehavior="initialRoute"
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
      >
        {/* Only declared screens are rendered by this navigator. */}
        <Tabs.Screen name="home" />
        <Tabs.Screen name="audio" />
        <Tabs.Screen name="vision" />
        <Tabs.Screen name="profile" />
      </Tabs>
      <NowPlayingBar bottom={tabTop + spacing.sm} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
