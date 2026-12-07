import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { toDayKey } from '@/lib/dates';
import { zustandStorage } from '@/lib/storage';
import type { JournalEntry } from '@/types';
import { track } from '@/services/analytics';

type EntryFields = Pick<JournalEntry, 'gratitude' | 'manifesting' | 'reflection'>;

interface JournalState {
  entries: Record<string, JournalEntry>;
  upsertEntry(date: string, patch: Partial<EntryFields>): JournalEntry;
  deleteEntry(date: string): void;
}

const MAX_FIELD_LENGTH = 500;

export const useJournalStore = create<JournalState>()(
  persist(
    (set, get) => ({
      entries: {},

      upsertEntry: (date, patch) => {
        const existing = get().entries[date];
        const clip = (v: string | undefined, fallback: string) => (v ?? fallback).slice(0, MAX_FIELD_LENGTH);
        const entry: JournalEntry = {
          date,
          gratitude: clip(patch.gratitude, existing?.gratitude ?? ''),
          manifesting: clip(patch.manifesting, existing?.manifesting ?? ''),
          reflection: clip(patch.reflection, existing?.reflection ?? ''),
          updatedAt: new Date().toISOString(),
        };
        const isEmpty = !entry.gratitude.trim() && !entry.manifesting.trim() && !entry.reflection.trim();
        if (!existing && !isEmpty) track('journal_entry_added');
        set((s) => {
          if (isEmpty) {
            const { [date]: _removed, ...rest } = s.entries;
            return { entries: rest };
          }
          return { entries: { ...s.entries, [date]: entry } };
        });
        return entry;
      },

      deleteEntry: (date) =>
        set((s) => {
          const { [date]: _removed, ...rest } = s.entries;
          return { entries: rest };
        }),
    }),
    { name: 'journal.v1', version: 1, storage: zustandStorage, partialize: (s) => ({ entries: s.entries }) },
  ),
);

export const selectTodayEntry = (s: JournalState): JournalEntry | undefined => s.entries[toDayKey()];
export const selectEntryList = (s: JournalState): JournalEntry[] => Object.values(s.entries);

export const resetJournalStore = () => useJournalStore.setState({ entries: {} });
