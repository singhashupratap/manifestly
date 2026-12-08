import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import Constants from 'expo-constants';
import {
  Bell,
  FileText,
  Headphones,
  LogIn,
  LogOut,
  Mail,
  Moon,
  Palette,
  Camera,
  ImagePlus,
  Pencil,
  ShieldCheck,
  Trash2,
  Vibrate,
  MessageCircleHeart,
  Sparkles,
  Star,
  Compass,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenBackdrop } from '@/components/backgrounds/ScreenBackdrop';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { Avatar } from '@/components/profile/Avatar';
import { CloudBackupRow } from '@/components/profile/CloudBackupRow';
import { DeveloperCard } from '@/components/profile/DeveloperCard';
import { PlanCard } from '@/components/profile/PlanCard';
import { ReminderSettings } from '@/components/profile/ReminderSettings';
import { SettingsGroup, SettingsRow } from '@/components/profile/SettingsRow';
import { StatsGrid } from '@/components/profile/StatsGrid';
import { AppText, BottomSheet, Button, GlassCard, IconButton, PressableScale, SegmentedControl, TextField } from '@/components/ui';
import { getTheme } from '@/constants/backgrounds';
import { spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { config } from '@/lib/config';
import { createId } from '@/lib/id';
import { firstNameOf } from '@/lib/text';
import { stop as stopAudio } from '@/services/audioEngine';
import { auth } from '@/services/auth';
import { backupNow } from '@/services/cloudBackup';
import { haptic } from '@/services/haptics';
import { emailSupport, openPrivacyPolicy, openTerms, sendFeedback } from '@/services/links';
import { openStoreReviewPage } from '@/services/review';
import { deleteAllMedia, deleteMedia, persistFile } from '@/services/mediaFiles';
import { cancelAllNotifications } from '@/services/notifications';
import { isDemoToggleAvailable, resetAllStores, useSubscriptionStore, useTourStore, useUserStore, type Appearance, type AudioQuality } from '@/store';

const APPEARANCE: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];
const QUALITY: { value: AudioQuality; label: string }[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'high', label: 'High' },
];
const PROVIDER_LABEL = { apple: 'Apple', google: 'Google', email: 'Email' } as const;

/** Screen 10 — Profile & Settings. */
export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { colors } = useAppTheme();
  const firstName = useUserStore((s) => s.profile.firstName);
  const authState = useUserStore((s) => s.auth);
  const prefs = useUserStore((s) => s.preferences);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(firstName);
  const [working, setWorking] = useState(false);

  const isGuest = authState.status === 'guest';
  const user = authState.user;
  const photoUri = useUserStore((s) => s.profile.photoUri);
  const [savingPhoto, setSavingPhoto] = useState(false);

  const openProfileEditor = () => {
    setNameDraft(firstName);
    setEditingName(true);
  };

  const choosePhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    setSavingPhoto(true);
    try {
      const uri = await persistFile(result.assets[0].uri, 'avatar', createId(), '.jpg');
      const previous = useUserStore.getState().profile.photoUri;
      useUserStore.getState().setProfilePhoto(uri);
      if (previous && previous !== uri) deleteMedia(previous);
      haptic.success();
    } catch {
      Alert.alert('Could not use this photo', 'Please try another one.');
    } finally {
      setSavingPhoto(false);
    }
  };

  const removePhoto = () => {
    const previous = useUserStore.getState().profile.photoUri;
    useUserStore.getState().setProfilePhoto(null);
    deleteMedia(previous);
  };
  const accountLine = isGuest
    ? 'Guest · data stays on this device'
    : user
      ? `${user.email ?? 'Signed in'} · ${PROVIDER_LABEL[user.provider as keyof typeof PROVIDER_LABEL] ?? user.provider}`
      : '';

  const finishAndRestart = () => {
    if (router.canDismiss()) router.dismissAll();
    router.replace('/');
  };

  const signOut = () =>
    Alert.alert('Sign out?', 'Your data stays on this device and syncs back when you sign in again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          setWorking(true);
          stopAudio();
          try {
            // Save the latest changes first so nothing is lost after signing out (max 8 s).
            await Promise.race([backupNow({ onlyIfChanged: true }), new Promise((r) => setTimeout(r, 8000))]).catch(() => undefined);
            await auth.signOut();
            await useSubscriptionStore.getState().logOut();
          } finally {
            useUserStore.getState().signOutLocal();
            setWorking(false);
            router.replace('/');
          }
        },
      },
    ]);

  /** Wipes everything on this device; for signed-in users also deletes the server account first. */
  const eraseEverything = async () => {
    setWorking(true);
    try {
      stopAudio();
      if (authState.status === 'authenticated') {
        const res = await auth.deleteAccount();
        if (!res.ok) {
          Alert.alert('Could not delete account', `${res.message}\n\nPlease try again or contact ${config.supportEmail}.`);
          return;
        }
        await useSubscriptionStore.getState().logOut();
      }
      await cancelAllNotifications().catch(() => undefined);
      deleteAllMedia();
      resetAllStores();
      haptic.success();
      finishAndRestart();
    } finally {
      setWorking(false);
    }
  };

  const confirmDelete = () =>
    Alert.alert(
      isGuest ? 'Erase all data?' : 'Delete your account?',
      `This permanently deletes your ${isGuest ? '' : 'account, '}recordings, vision boards, journal and progress. This cannot be undone.\n\nActive subscriptions are billed by the App Store / Google Play: cancel them in your store account settings.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: isGuest ? 'Erase' : 'Delete', style: 'destructive', onPress: () => void eraseEverything() },
      ],
    );

  const version = Constants.expoConfig?.version ?? '1.0.0';
  const ENV_LABEL = { development: 'Development', preview: 'Demo', staging: 'Staging (real login)', production: 'Production' } as const;

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + spacing.sm }]}>
      <ScreenBackdrop />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabSpace + spacing.lg }]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <PressableScale onPress={openProfileEditor} accessibilityRole="button" accessibilityLabel={photoUri ? 'Change profile photo' : 'Add a profile photo'}>
            <Avatar photoUri={photoUri} name={firstName} size={60} />
            <View style={[styles.cameraBadge, { backgroundColor: colors.surfaceElevated, borderColor: colors.backgroundSolid }]}>
              <Camera size={13} color={colors.primary} />
            </View>
          </PressableScale>
          <View style={styles.flex}>
            <AppText variant="title" numberOfLines={1} accessibilityRole="header">
              {firstName || 'Your profile'}
            </AppText>
            <AppText variant="caption" tone="muted" numberOfLines={1}>
              {accountLine}
            </AppText>
          </View>
          <IconButton
            icon={<Pencil size={18} color={colors.text} />}
            onPress={openProfileEditor}
            accessibilityLabel="Edit profile"
          />
        </View>

        <PlanCard />

        <View style={styles.section}>
          <AppText variant="overline" tone="subtle">
            Your practice
          </AppText>
          <StatsGrid />
        </View>

        <View style={styles.section}>
          <View style={styles.sectionTitle}>
            <Bell size={14} color={colors.textSubtle} />
            <AppText variant="overline" tone="subtle">
              Notification schedule
            </AppText>
          </View>
          <GlassCard>
            <ReminderSettings />
          </GlassCard>
        </View>

        <SettingsGroup title="Personalize">
          <SettingsRow icon={<Palette size={18} color={colors.primary} />} label="Theme Studio" value={getTheme(prefs.themeId).name} onPress={() => router.push('/theme-studio')} />
          <SettingsRow
            icon={<Sparkles size={18} color={colors.primary} />}
            label="Theme across the app"
            toggle={{ value: prefs.themeEverywhere, onChange: (v) => useUserStore.getState().setThemeEverywhere(v) }}
          />
          {prefs.themeEverywhere ? null : (
            <View style={styles.inlineSetting}>
              <SettingsRow icon={<Moon size={18} color={colors.primary} />} label="Appearance" />
              <View style={styles.inlinePad}>
                <SegmentedControl options={APPEARANCE} value={prefs.appearance} onChange={(v) => useUserStore.getState().setAppearance(v)} />
              </View>
            </View>
          )}
          <View style={styles.inlineSetting}>
            <SettingsRow icon={<Headphones size={18} color={colors.primary} />} label="Recording quality" />
            <View style={styles.inlinePad}>
              <SegmentedControl options={QUALITY} value={prefs.audioQuality} onChange={(v) => useUserStore.getState().setAudioQuality(v)} />
              <AppText variant="caption" tone="muted">
                High sounds richer; Standard saves storage. Applies to new recordings.
              </AppText>
            </View>
          </View>
          <SettingsRow
            icon={<Vibrate size={18} color={colors.primary} />}
            label="Haptics"
            toggle={{ value: prefs.hapticsEnabled, onChange: (v) => useUserStore.getState().setHapticsEnabled(v) }}
          />
        </SettingsGroup>

        <SettingsGroup title="Support & legal">
          <SettingsRow icon={<Star size={18} color={colors.gold} fill={colors.gold} />} label={`Rate ${config.appName}`} value="It really helps" onPress={() => void openStoreReviewPage()} />
          <SettingsRow
            icon={<Compass size={18} color={colors.primary} />}
            label="Replay app tour"
            value="What each button does"
            onPress={() => {
              useTourStore.getState().resetTours();
              router.navigate('/home');
            }}
          />
          <SettingsRow icon={<MessageCircleHeart size={18} color={colors.primary} />} label="Send feedback or an idea" onPress={sendFeedback} />
          <SettingsRow icon={<Mail size={18} color={colors.primary} />} label="Contact support" onPress={emailSupport} />
          <SettingsRow icon={<ShieldCheck size={18} color={colors.primary} />} label="Privacy Policy" onPress={openPrivacyPolicy} />
          <SettingsRow icon={<FileText size={18} color={colors.primary} />} label="Terms of Use" onPress={openTerms} />
        </SettingsGroup>

        <SettingsGroup title="Account">
          <CloudBackupRow />
          {isGuest ? (
            <SettingsRow
              icon={<LogIn size={18} color={colors.primary} />}
              label="Create account or sign in"
              onPress={() => router.push({ pathname: '/sign-in', params: { mode: 'signup' } })}
            />
          ) : (
            <SettingsRow icon={<LogOut size={18} color={colors.primary} />} label="Sign out" onPress={working ? undefined : signOut} />
          )}
          <SettingsRow
            icon={<Trash2 size={18} color={colors.danger} />}
            label={isGuest ? 'Erase all data' : 'Delete account'}
            destructive
            onPress={working ? undefined : confirmDelete}
          />
        </SettingsGroup>

        {isDemoToggleAvailable ? <DeveloperCard /> : null}

        <AppText variant="caption" tone="subtle" align="center">
          {config.appName} {version} · {config.isTestBuild ? `${ENV_LABEL[config.appEnv]} build` : config.tagline}
        </AppText>
      </ScrollView>

      <BottomSheet visible={editingName} onClose={() => setEditingName(false)} title="Edit profile">
        <View style={styles.sheet}>
          <View style={styles.photoRow}>
            <PressableScale onPress={choosePhoto} disabled={savingPhoto} accessibilityRole="button" accessibilityLabel={photoUri ? 'Change profile photo' : 'Add a profile photo'}>
              <Avatar photoUri={photoUri} name={nameDraft || firstName} size={96} />
              <View style={[styles.cameraBadgeLarge, { backgroundColor: colors.primary, borderColor: colors.surfaceElevated }]}>
                <Camera size={16} color={colors.onPrimary} />
              </View>
            </PressableScale>
            <View style={styles.photoActions}>
              <Button
                title={savingPhoto ? 'Saving…' : photoUri ? 'Change photo' : 'Add photo'}
                variant="secondary"
                size="md"
                icon={<ImagePlus size={18} color={colors.text} />}
                onPress={choosePhoto}
                disabled={savingPhoto}
              />
              {photoUri ? <Button title="Remove photo" variant="ghost" size="md" onPress={removePhoto} /> : null}
            </View>
          </View>
          <TextField label="Your name" value={nameDraft} onChangeText={setNameDraft} placeholder="First name" maxLength={30} autoCapitalize="words" returnKeyType="done" />
          <Button
            title="Save"
            onPress={() => {
              useUserStore.getState().setFirstName(firstNameOf(nameDraft) || nameDraft.trim());
              haptic.success();
              setEditingName(false);
            }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cameraBadge: { position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  cameraBadgeLarge: { position: 'absolute', right: 0, bottom: 0, width: 32, height: 32, borderRadius: 16, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  photoActions: { flex: 1, gap: spacing.xs },
  flex: { flex: 1 },
  section: { gap: spacing.sm },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
  inlineSetting: { paddingBottom: spacing.md, gap: spacing.sm },
  inlinePad: { paddingHorizontal: spacing.md, gap: spacing.xs },
  sheet: { gap: spacing.md },
});
