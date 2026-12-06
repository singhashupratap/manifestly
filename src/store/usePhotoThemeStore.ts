import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '@/lib/storage';

/** How much the photo is darkened so affirmations stay readable on it. */
export type PhotoDim = 'soft' | 'medium' | 'strong';

export interface PhotoTheme {
  /** Theme id, always starting with `photo:`. */
  id: string;
  /** Path relative to the document directory (`themes/<id>.jpg`); resolve with `mediaUri()`. */
  uri: string;
  dim: PhotoDim;
  createdAt: string;
}

interface PhotoThemeState {
  photos: PhotoTheme[];
  add(photo: PhotoTheme): void;
  setDim(id: string, dim: PhotoDim): void;
  /** Removes a photo background and returns it so its file can be deleted. */
  remove(id: string): PhotoTheme | null;
}

export const PHOTO_THEME_PREFIX = 'photo:';
export const isPhotoThemeId = (id: string | null | undefined) => !!id && id.startsWith(PHOTO_THEME_PREFIX);

/** Pro users' own photos as affirmation backgrounds (Theme Studio → Your photos). */
export const usePhotoThemeStore = create<PhotoThemeState>()(
  persist(
    (set, get) => ({
      photos: [],
      add: (photo) => set((s) => ({ photos: [photo, ...s.photos] })),
      setDim: (id, dim) => set((s) => ({ photos: s.photos.map((p) => (p.id === id ? { ...p, dim } : p)) })),
      remove: (id) => {
        const photo = get().photos.find((p) => p.id === id) ?? null;
        set((s) => ({ photos: s.photos.filter((p) => p.id !== id) }));
        return photo;
      },
    }),
    { name: 'photoThemes.v1', version: 1, storage: zustandStorage, partialize: (s) => ({ photos: s.photos }) },
  ),
);

export const resetPhotoThemeStore = () => usePhotoThemeStore.setState({ photos: [] });
