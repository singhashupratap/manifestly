import { Directory, File, Paths } from 'expo-file-system';
import { config } from '@/lib/config';

/**
 * User media lives under the document directory (backed up, never purged by the OS).
 * Stores keep paths *relative* to it because iOS changes the absolute container path
 * between app updates.
 */
export const MEDIA_FOLDERS = { recordings: 'recordings', meditations: 'meditations', vision: 'vision', themes: 'themes', avatar: 'avatar' } as const;
type Folder = keyof typeof MEDIA_FOLDERS;

function folder(name: Folder): Directory {
  const dir = new Directory(Paths.document, MEDIA_FOLDERS[name]);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/** Absolute URI for a stored relative path (absolute URIs pass through unchanged). */
export function mediaUri(stored: string): string {
  if (/^[a-z]+:\/\//i.test(stored)) return stored;
  return new File(Paths.document, stored).uri;
}

function extensionOf(uri: string, fallback: string) {
  const match = /\.([a-z0-9]{2,5})(?:\?|$)/i.exec(uri);
  return match ? `.${match[1].toLowerCase()}` : fallback;
}

/** Moves a temporary file (recorder output, picker cache) into permanent storage. */
export async function persistFile(tempUri: string, folderName: Folder, id: string, fallbackExt: string): Promise<string> {
  const source = new File(tempUri);
  const name = `${id}${extensionOf(tempUri, fallbackExt)}`;
  const dest = new File(folder(folderName), name);
  if (dest.exists) dest.delete();
  await source.copy(dest);
  try {
    source.delete();
  } catch {
    // Temp files may be read-only (e.g. picker cache); the OS reclaims them.
  }
  return `${MEDIA_FOLDERS[folderName]}/${name}`;
}

export function deleteMedia(stored: string | null | undefined) {
  if (!stored) return;
  try {
    const file = new File(mediaUri(stored));
    if (file.exists) file.delete();
  } catch (e) {
    if (__DEV__) console.warn('[media] delete failed', e);
  }
}

/** Removes every user media file (Delete Account). */
export function deleteAllMedia() {
  for (const name of Object.keys(MEDIA_FOLDERS) as Folder[]) {
    try {
      const dir = new Directory(Paths.document, MEDIA_FOLDERS[name]);
      if (dir.exists) dir.delete();
    } catch (e) {
      if (__DEV__) console.warn('[media] folder delete failed', e);
    }
  }
}

/** Remote voice track for a guided meditation, when a CDN base URL is configured. */
export function meditationVoiceUrl(meditationId: string): string | null {
  if (!config.meditationAudioBaseUrl) return null;
  return `${config.meditationAudioBaseUrl.replace(/\/+$/, '')}/${meditationId}.mp3`;
}

/** Downloads a meditation's voice track for offline use; returns the stored relative path. */
export async function downloadMeditation(meditationId: string): Promise<string> {
  const url = meditationVoiceUrl(meditationId);
  if (!url) throw new Error('Voice tracks are not configured for download.');
  const dest = new File(folder('meditations'), `${meditationId}.mp3`);
  if (dest.exists) dest.delete();
  await File.downloadFileAsync(url, dest);
  return `${MEDIA_FOLDERS.meditations}/${meditationId}.mp3`;
}
