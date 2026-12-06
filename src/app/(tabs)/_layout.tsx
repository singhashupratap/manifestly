import { StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';
import { NowPlayingBar } from '@/components/audio/NowPlayingBar';
import { TabBar, useTabBarTop } from '@/components/navigation/TabBar';
import { spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';

export const unstable_settings = { initialRouteName: 'index' };

export default function TabsLayout() {
  const { colors } = useAppTheme();
  const tabTop = useTabBarTop();
  return (
    <View style={styles.root}>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
      />
      <NowPlayingBar bottom={tabTop + spacing.sm} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
