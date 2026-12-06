import { Platform } from 'react-native';
import { setAudioModeAsync } from 'expo-audio';

/**
 * Playback: keeps playing with the screen locked or the silent switch on.
 * Recording: enables the microphone input (iOS switches the session category).
 */
export async function configureAudioSession(mode: 'playback' | 'recording') {
  if (Platform.OS === 'web') return;
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: mode === 'playback',
    interruptionMode: 'doNotMix',
    allowsRecording: mode === 'recording',
    shouldRouteThroughEarpiece: false,
  });
}
