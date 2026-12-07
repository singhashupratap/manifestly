import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { VISION_TEXT_MAX } from '@/data/goals';
import { canAddBoard, canAddPhoto } from '@/features/gating';
import { createId } from '@/lib/id';
import { zustandStorage } from '@/lib/storage';
import type { GateResult, VisionBoard, VisionItem } from '@/types';
import { getTier } from './useSubscriptionStore';
import { track } from '@/services/analytics';

interface VisionState {
  boards: VisionBoard[];
  activeBoardId: string;

  createBoard(title: string): GateResult & { board?: VisionBoard };
  renameBoard(boardId: string, title: string): void;
  /** Deletes a board and returns its items so their files can be removed. The last board is kept. */
  deleteBoard(boardId: string): VisionItem[];
  setActiveBoard(boardId: string): void;
  /** Adds as many items as the plan allows; reports how many were rejected. */
  addItems(boardId: string, items: VisionItem[]): GateResult & { added: number; rejected: number };
  updateItem(boardId: string, itemId: string, patch: Partial<Pick<VisionItem, 'caption' | 'category' | 'textStyle'>>): void;
  removeItem(boardId: string, itemId: string): VisionItem | null;
}

const makeBoard = (title: string): VisionBoard => ({
  id: createId(),
  title: title.trim() || 'My Vision',
  createdAt: new Date().toISOString(),
  items: [],
});

const freshState = () => {
  const board = makeBoard('My Vision');
  return { boards: [board], activeBoardId: board.id };
};

export const useVisionStore = create<VisionState>()(
  persist(
    (set, get) => ({
      ...freshState(),

      createBoard: (title) => {
        const gate = canAddBoard(getTier(), get().boards.length);
        if (!gate.allowed) return gate;
        const board = makeBoard(title);
        set((s) => ({ boards: [...s.boards, board], activeBoardId: board.id }));
        return { allowed: true, board };
      },

      renameBoard: (boardId, title) =>
        set((s) => ({
          boards: s.boards.map((b) => (b.id === boardId ? { ...b, title: title.trim() || b.title } : b)),
        })),

      deleteBoard: (boardId) => {
        const { boards, activeBoardId } = get();
        const target = boards.find((b) => b.id === boardId);
        if (!target) return [];
        if (boards.length === 1) {
          // Never leave the user without a board: clear it instead.
          set({ boards: [{ ...target, items: [] }] });
          return target.items;
        }
        const remaining = boards.filter((b) => b.id !== boardId);
        set({ boards: remaining, activeBoardId: activeBoardId === boardId ? remaining[0].id : activeBoardId });
        return target.items;
      },

      setActiveBoard: (boardId) => {
        if (get().boards.some((b) => b.id === boardId)) set({ activeBoardId: boardId });
      },

      addItems: (boardId, items) => {
        const board = get().boards.find((b) => b.id === boardId);
        if (!board) return { allowed: true, added: 0, rejected: items.length };
        const tier = getTier();
        const accepted: VisionItem[] = [];
        let lastGate: GateResult = { allowed: true };
        for (const item of items) {
          lastGate = canAddPhoto(tier, board.items.length + accepted.length);
          if (!lastGate.allowed) break;
          accepted.push(item);
        }
        if (accepted.length > 0) {
          set((s) => ({
            boards: s.boards.map((b) => (b.id === boardId ? { ...b, items: [...accepted, ...b.items] } : b)),
          }));
          track('vision_item_added', { count: accepted.length });
        }
        return { ...lastGate, added: accepted.length, rejected: items.length - accepted.length };
      },

      updateItem: (boardId, itemId, patch) =>
        set((s) => ({
          boards: s.boards.map((b) =>
            b.id === boardId
              ? { ...b, items: b.items.map((i) => (i.id === itemId ? { ...i, ...patch, caption: (patch.caption ?? i.caption).slice(0, VISION_TEXT_MAX) } : i)) }
              : b,
          ),
        })),

      removeItem: (boardId, itemId) => {
        const item = get().boards.find((b) => b.id === boardId)?.items.find((i) => i.id === itemId) ?? null;
        set((s) => ({
          boards: s.boards.map((b) => (b.id === boardId ? { ...b, items: b.items.filter((i) => i.id !== itemId) } : b)),
        }));
        return item;
      },
    }),
    {
      name: 'vision.v1',
      version: 1,
      storage: zustandStorage,
      partialize: (s) => ({ boards: s.boards, activeBoardId: s.activeBoardId }),
    },
  ),
);

export const selectActiveBoard = (s: VisionState): VisionBoard =>
  s.boards.find((b) => b.id === s.activeBoardId) ?? s.boards[0];

/** Every photo across all boards, newest first (source for the Mind Movie). */
export const selectAllVisionItems = (s: VisionState): VisionItem[] =>
  s.boards.flatMap((b) => b.items).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

export const resetVisionStore = () => useVisionStore.setState(freshState());
