'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToastDismissReason, ToastItem } from './toast.js';

export type ToastPauseReason = 'hovered' | 'focused' | 'hidden' | 'source';

/** An item's identity and duration own its timer, independently of the renderer. */
export function useToastCountdown(
  item: Pick<ToastItem, 'id' | 'duration'>,
  active: boolean,
  onDismiss: (id: string, reason: ToastDismissReason) => void,
) {
  const duration = Number.isFinite(item.duration) && item.duration! > 0 ? item.duration! : 0;
  const timer = useRef<number | null>(null);
  const remaining = useRef(0);
  const started = useRef(0);
  const expired = useRef(false);
  const paused = useRef<Record<ToastPauseReason, boolean>>({
    hovered: false,
    focused: false,
    hidden: false,
    source: false,
  });
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const idRef = useRef(item.id);
  idRef.current = item.id;
  const activeRef = useRef(active);
  activeRef.current = active;

  const pause = useCallback(() => {
    if (timer.current === null) return;
    window.clearTimeout(timer.current);
    timer.current = null;
    remaining.current = Math.max(0, remaining.current - (performance.now() - started.current));
  }, []);
  const resume = useCallback(() => {
    if (
      !activeRef.current ||
      !duration ||
      expired.current ||
      timer.current !== null ||
      Object.values(paused.current).some(Boolean)
    )
      return;
    started.current = performance.now();
    timer.current = window.setTimeout(
      () => {
        timer.current = null;
        remaining.current = Math.max(0, remaining.current - (performance.now() - started.current));
        if (remaining.current > 0) resume();
        else {
          expired.current = true;
          onDismissRef.current(idRef.current, 'timeout');
        }
      },
      Math.min(remaining.current, 2_147_483_647),
    );
  }, [duration]);
  const setPause = useCallback(
    (reason: ToastPauseReason, next: boolean) => {
      if (paused.current[reason] === next) return;
      paused.current[reason] = next;
      if (next) pause();
      else resume();
    },
    [pause, resume],
  );

  useEffect(() => {
    const update = () => setPause('hidden', document.visibilityState === 'hidden');
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [setPause]);
  useEffect(() => {
    remaining.current = duration;
    expired.current = false;
    if (active) resume();
    return pause;
  }, [active, item.id, duration, pause, resume]);
  return setPause;
}

type Announcement = { text: string; sequence: number };

/** Announce each added or changed item once, with the priority the host supplied. */
export function ToastAnnouncements({ items, className }: { items: readonly ToastItem[]; className: string }) {
  const previous = useRef(new Map<string, string>());
  const [announcements, setAnnouncements] = useState<{ polite: Announcement; assertive: Announcement }>({
    polite: { text: '', sequence: 0 },
    assertive: { text: '', sequence: 0 },
  });
  useEffect(() => {
    const next = new Map<string, string>();
    const changed: { polite: string[]; assertive: string[] } = { polite: [], assertive: [] };
    for (const item of items) {
      const priority = item.priority ?? 'polite';
      const message = [item.title, item.description, item.action?.label].filter(Boolean).join('. ');
      const revision = JSON.stringify([priority, message]);
      next.set(item.id, revision);
      if (previous.current.get(item.id) !== revision && message) changed[priority].push(message);
    }
    previous.current = next;
    if (!changed.polite.length && !changed.assertive.length) return;
    setAnnouncements((current) => ({
      polite: changed.polite.length
        ? { text: changed.polite.join('. '), sequence: current.polite.sequence + 1 }
        : current.polite,
      assertive: changed.assertive.length
        ? { text: changed.assertive.join('. '), sequence: current.assertive.sequence + 1 }
        : current.assertive,
    }));
  }, [items]);
  return (
    <>
      <div data-slot="toast-announcement" className={className} role="status" aria-atomic="true">
        <span key={announcements.polite.sequence}>{announcements.polite.text}</span>
      </div>
      <div data-slot="toast-announcement" className={className} role="alert" aria-atomic="true">
        <span key={announcements.assertive.sequence}>{announcements.assertive.text}</span>
      </div>
    </>
  );
}
