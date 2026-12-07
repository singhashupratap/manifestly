import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { CloudUpload } from 'lucide-react-native';
import { AppText, BottomSheet, Button } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  backupNow,
  getCloudBackupInfo,
  isCloudBackupAvailable,
  restoreFromCloud,
  useBackupStore,
  type CloudBackupInfo,
} from '@/services/cloudBackup';
import { haptic } from '@/services/haptics';
import { useUserStore } from '@/store';
import { SettingsRow } from './SettingsRow';

function ago(ms: number) {
  const minutes = Math.round((Date.now() - ms) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

/** Profile → Account → "Cloud backup": status, Back up now, Restore. */
export function CloudBackupRow() {
  const { colors } = useAppTheme();
  const authStatus = useUserStore((s) => s.auth.status);
  const userId = useUserStore((s) => s.auth.user?.id ?? null);
  const lastBackupAt = useBackupStore((s) => (s.userId === userId ? s.lastBackupAt : null));
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<'backup' | 'restore' | null>(null);
  const [cloud, setCloud] = useState<CloudBackupInfo | null | undefined>(undefined);

  const signedIn = authStatus === 'authenticated';
  const available = isCloudBackupAvailable() && signedIn && !!userId && !userId.startsWith('demo-');

  useEffect(() => {
    if (!open || !available) return;
    setCloud(undefined);
    getCloudBackupInfo()
      .then(setCloud)
      .catch(() => setCloud(null));
  }, [open, available, lastBackupAt]);

  const onPress = () => {
    if (!signedIn) {
      Alert.alert('Keep your data safe', 'Create a free account to back up your affirmations, vision board, journal and streak, and get them back on a new phone.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Create account', onPress: () => router.push({ pathname: '/sign-in', params: { mode: 'signup' } }) },
      ]);
      return;
    }
    if (!available) {
      Alert.alert('Cloud backup', 'Cloud backup turns on in the live app (it is off in Demo Mode).');
      return;
    }
    setOpen(true);
  };

  const runBackup = async (replaceOtherDevice = false) => {
    setBusy('backup');
    const result = await backupNow({ replaceOtherDevice });
    setBusy(null);
    if (result.ok) {
      haptic.success();
      return;
    }
    if (result.needsChoice) {
      Alert.alert('Replace your backup?', 'This account already has a backup from another phone. Replacing it saves this phone’s data instead. To keep the old data, tap Restore.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', style: 'destructive', onPress: () => void runBackup(true) },
      ]);
      return;
    }
    haptic.error();
    Alert.alert('Backup failed', result.message);
  };

  const runRestore = () =>
    Alert.alert('Restore from backup?', 'Your affirmations, vision board, journal, recordings, streak and settings on this phone will be replaced by the backup.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Restore',
        onPress: async () => {
          setBusy('restore');
          const result = await restoreFromCloud();
          setBusy(null);
          if (result.ok) {
            haptic.success();
            setOpen(false);
            const note = result.missing > 0 ? ` ${result.missing} file(s) could not be downloaded.` : '';
            Alert.alert('Restored', `Everything from your backup is back on this phone.${note}`);
          } else {
            haptic.error();
            Alert.alert('Restore failed', result.message);
          }
        },
      },
    ]);

  const value = !signedIn ? 'Sign in to turn on' : !available ? 'Off in Demo' : lastBackupAt ? ago(lastBackupAt) : 'Not yet';
  const cloudLine =
    cloud === undefined
      ? 'Checking your backup…'
      : cloud
        ? `Saved in the cloud: ${new Date(cloud.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })} · ${cloud.mediaCount} photo/recording file${cloud.mediaCount === 1 ? '' : 's'}`
        : 'No backup in the cloud yet.';

  return (
    <>
      <SettingsRow icon={<CloudUpload size={18} color={colors.primary} />} label="Cloud backup" value={value} onPress={onPress} />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Cloud backup">
        <View style={styles.body}>
          <AppText variant="body" tone="muted">
            Your affirmations, vision board photos, journal, voice recordings, streak, reminders and settings are saved privately to your account. Only you can see them.
          </AppText>
          <AppText variant="caption" tone="subtle">
            Backs up automatically when you leave the app. Pro is linked to your Apple / Google account, so use “Restore purchases” for that.
          </AppText>
          <AppText variant="bodyMedium">{cloudLine}</AppText>
          <Button title={busy === 'backup' ? 'Backing up…' : 'Back up now'} onPress={() => void runBackup()} loading={busy === 'backup'} disabled={busy !== null} />
          {cloud ? (
            <Button title={busy === 'restore' ? 'Restoring…' : 'Restore from backup'} variant="secondary" onPress={runRestore} loading={busy === 'restore'} disabled={busy !== null} />
          ) : null}
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
});
