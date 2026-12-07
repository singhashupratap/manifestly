import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { config } from '@/lib/config';

export const openPrivacyPolicy = () => WebBrowser.openBrowserAsync(config.privacyUrl).catch(() => undefined);
export const openTerms = () => WebBrowser.openBrowserAsync(config.termsUrl).catch(() => undefined);
export const openUrl = (url: string) => Linking.openURL(url).catch(() => undefined);
export const emailSupport = () => Linking.openURL(`mailto:${config.supportEmail}`).catch(() => undefined);

/** Feedback / feature idea email, with app version and device details filled in for faster help. */
export const sendFeedback = () => {
  const version = Constants.expoConfig?.version ?? '';
  const subject = `${config.appName} feedback`;
  const body = `\n\n\n—\nApp ${version} · ${Platform.OS} ${String(Platform.Version)}`;
  return Linking.openURL(`mailto:${config.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`).catch(() => undefined);
};
