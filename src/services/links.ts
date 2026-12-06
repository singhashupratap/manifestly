import { Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { config } from '@/lib/config';

export const openPrivacyPolicy = () => WebBrowser.openBrowserAsync(config.privacyUrl).catch(() => undefined);
export const openTerms = () => WebBrowser.openBrowserAsync(config.termsUrl).catch(() => undefined);
export const openUrl = (url: string) => Linking.openURL(url).catch(() => undefined);
export const emailSupport = () => Linking.openURL(`mailto:${config.supportEmail}`).catch(() => undefined);
