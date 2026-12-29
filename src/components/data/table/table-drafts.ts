'use client';

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react';

type Draft = { text: string; pending?: boolean; error?: string };
type Store = Map<string, Session>;
type Slot = { store: Store; key: string; row: string; column: string };
type Session = ReturnType<typeof createSession>;

export const DraftSlot = createContext<Slot | null>(null);

/** Only open editors occupy this table-local map. The view may unmount them
 * when an item changes group, leaves the page or is hidden by a filter. */
export function useTableDrafts(
  rows: ReadonlyMap<string, unknown>,
  columns: ReadonlyMap<string, unknown>,
  suspended: boolean,
) {
  const [store] = useState<Store>(() => new Map());
  useEffect(() => {
    if (suspended) return;
    for (const [key, item] of store) {
      if (!item.slot || !rows.has(item.slot.row) || !columns.has(item.slot.column)) store.delete(key);
    }
  }, [rows, columns, store, suspended]);
  return (row: string, column: string): Slot => ({ row, column, key: JSON.stringify([row, column]), store });
}

function createSession(slot: Slot | null) {
  let snapshot: Draft | null = null;
  const listeners = new Set<() => void>();
  return {
    slot,
    read: (): Draft | null => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    write(draft: Draft | null) {
      if (slot) {
        // A late rejection for a removed record must not replace a new editor.
        if (snapshot && slot.store.get(slot.key) !== this) return;
        if (draft) slot.store.set(slot.key, this);
        else slot.store.delete(slot.key);
      }
      snapshot = draft;
      for (const listener of listeners) listener();
    },
  };
}

const initial = () => null;

/** Subscribe just the affected cell. Typing never updates the whole table. */
export function useCellDraft(beforeClose: () => void) {
  const slot = useContext(DraftSlot);
  const [session] = useState(() => slot?.store.get(slot.key) ?? createSession(slot));
  // A pending save may finish after paging has remounted the editor.
  // Let the current subscriber check focus before its editor leaves the DOM.
  const subscribe = useCallback(
    (notify: () => void) =>
      session.subscribe(() => {
        if (session.read() === null) beforeClose();
        notify();
      }),
    [session, beforeClose],
  );
  const state = useSyncExternalStore(subscribe, session.read, initial);
  return { session, state };
}
