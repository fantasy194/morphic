'use client';

import * as React from 'react';

const ActivityContext = React.createContext(true);
const subscribers = new Set<() => void>();

function notifyVisibility() {
  for (const subscriber of [...subscribers]) {
    if (subscribers.has(subscriber)) subscriber();
  }
}

function subscribeVisibility(subscriber: () => void): () => void {
  if (typeof document === 'undefined') return () => {};
  if (subscribers.size === 0) document.addEventListener('visibilitychange', notifyVisibility);
  subscribers.add(subscriber);
  return () => {
    subscribers.delete(subscriber);
    if (subscribers.size === 0) document.removeEventListener('visibilitychange', notifyVisibility);
  };
}

function browserVisible(): boolean {
  return typeof document === 'undefined' || !document.hidden;
}

// A stable server and hydration snapshot; the browser value is read after hydration.
function serverVisible(): boolean {
  return true;
}

export interface ActivityProviderProps {
  /** Whether this host-owned region is active. Ancestors can also deactivate it. */
  active: boolean;
  children: React.ReactNode;
}

/** Compose host-owned activity flags without hiding or unmounting children. */
export function ActivityProvider({ active, children }: ActivityProviderProps) {
  const parentActive = React.useContext(ActivityContext);
  return <ActivityContext.Provider value={parentActive && active}>{children}</ActivityContext.Provider>;
}

/**
 * True when all enclosing providers are active and the document is visible.
 * Without a provider, only document visibility is considered. This reports
 * state; the host remains responsible for pausing or resuming work.
 */
export function usePageActivity(): boolean {
  const active = React.useContext(ActivityContext);
  const visible = React.useSyncExternalStore(subscribeVisibility, browserVisible, serverVisible);
  return active && visible;
}
