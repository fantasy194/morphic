'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FocusEvent,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { cornerStyle } from './corners.js';
import { useMotion } from './motion.js';
import { usePortalSettings } from './portal-settings.js';

export type ToastTone = 'neutral' | 'success' | 'warning' | 'danger';
export type ToastDismissReason = 'close' | 'escape' | 'timeout' | 'action';

export interface ToastItem {
  /** Stable and unique while the notification is in the stack. Give a new event a new ID. */
  id: string;
  title: string;
  description?: string;
  tone?: ToastTone;
  /** Zero or an omitted duration keeps the notification until dismissed. A changed duration restarts its timer. */
  duration?: number;
  /** Use assertive only for messages that cannot wait. */
  priority?: 'polite' | 'assertive';
  dismissLabel?: string;
  action?: {
    label: string;
    onClick: () => void;
    /** Request dismissal after the action is invoked. The host still owns removal. */
    dismissOnAction?: boolean;
  };
}

export type ToastInput = Omit<ToastItem, 'id'>;

export interface ToastStoreOptions {
  /** Maximum visible items. Must be a positive safe integer; defaults to 4. */
  limit?: number;
  /** Default duration in milliseconds. Zero keeps notifications open. */
  duration?: number;
}

export interface ToastStore {
  /**
   * Publish an event the caller has already determined occurred. The title
   * must not be blank. Dismissing actions run at most once per item; keep
   * dismissOnAction false for retries or async work and dismiss after confirmation.
   */
  push: (item: ToastInput) => string;
  /** Remove one item, or all items when no ID is supplied. Missing IDs are a no-op. */
  dismiss: (id?: string) => void;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => readonly ToastItem[];
}

// Only the counter is shared; each store owns its own items and subscribers.
// Distinct prefixes prevent one store's ID from dismissing another store's item.
let nextToastStoreId = 0;
const emptyServerSnapshot: readonly ToastItem[] = Object.freeze([]);
const getToastServerSnapshot = () => emptyServerSnapshot;

/**
 * Create an isolated notification store. Render its items in one controlled
 * ToastViewport and forward onDismiss to dismiss. No timers run in the store.
 * On overflow the oldest item is removed. Give each request its own store.
 * Durations are finite and non-negative; timers run only while a viewport is mounted.
 */
export function createToastStore({ limit = 4, duration = 0 }: ToastStoreOptions = {}): ToastStore {
  if (!Number.isSafeInteger(limit) || limit < 1)
    throw new RangeError('Toast store limit must be a positive safe integer');
  if (!Number.isFinite(duration) || duration < 0)
    throw new RangeError('Toast store duration must be finite and non-negative');
  const prefix = `mp-toast-store-${++nextToastStoreId}-`;
  let nextId = 0;
  let snapshot: readonly ToastItem[] = Object.freeze([]);
  const listeners = new Set<() => void>();

  const emit = () => {
    for (const listener of [...listeners]) if (listeners.has(listener)) listener();
  };
  const getSnapshot = () => snapshot;
  const subscribe = (listener: () => void) => {
    // Separate subscriptions remain independent even for the same callback.
    const subscription = () => listener();
    listeners.add(subscription);
    return () => {
      listeners.delete(subscription);
    };
  };
  const push = (item: ToastInput) => {
    if (typeof item.title !== 'string' || !item.title.trim())
      throw new TypeError('Toast title must not be empty');
    const itemDuration = item.duration ?? duration;
    if (!Number.isFinite(itemDuration) || itemDuration < 0)
      throw new RangeError('Toast duration must be finite and non-negative');
    const id = prefix + ++nextId;
    const originalAction = item.action;
    const originalClick = originalAction?.onClick;
    let acted = false;
    const action =
      originalAction && originalClick
        ? Object.freeze({
            ...originalAction,
            // A dismissing action such as Undo can be invoked only once, even
            // before React has removed its button or after the item is evicted.
            onClick: originalAction.dismissOnAction
              ? () => {
                  if (acted || !snapshot.some((entry) => entry.id === id)) return;
                  acted = true;
                  try {
                    originalClick();
                  } catch (error) {
                    acted = false;
                    throw error;
                  }
                }
              : originalClick,
          })
        : undefined;
    const entry: ToastItem = Object.freeze({ ...item, id, duration: itemDuration, action });
    snapshot = Object.freeze([...snapshot, entry].slice(-limit));
    emit();
    return id;
  };
  const dismiss = (id?: string) => {
    if (id === undefined) {
      if (!snapshot.length) return;
      snapshot = Object.freeze([]);
    } else {
      if (!snapshot.some((item) => item.id === id)) return;
      snapshot = Object.freeze(snapshot.filter((item) => item.id !== id));
    }
    emit();
  };
  return { push, dismiss, subscribe, getSnapshot };
}

/** Subscribe to one store. Transient notifications start empty during SSR. */
export function useToastItems(store: ToastStore): readonly ToastItem[] {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, getToastServerSnapshot);
}

export interface ToastViewportProps {
  items: readonly ToastItem[];
  onDismiss: (id: string, reason: ToastDismissReason) => void;
  label?: string;
  dismissLabel?: string;
  placement?: 'top-end' | 'top-start' | 'bottom-end' | 'bottom-start';
  /** By default the stack is portaled to document.body. Null disables the portal. */
  container?: HTMLElement | null;
  dir?: 'ltr' | 'rtl';
  className?: string;
}

type PauseReason = 'hovered' | 'focused' | 'hidden';
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function ToastCard({
  item,
  onDismiss,
  dismissLabel,
  previousFocus,
}: {
  item: ToastItem;
  onDismiss: ToastViewportProps['onDismiss'];
  dismissLabel: string;
  previousFocus: RefObject<HTMLElement | null>;
}) {
  const root = useRef<HTMLLIElement>(null);
  const duration = Number.isFinite(item.duration) && item.duration! > 0 ? item.duration! : 0;
  const timer = useRef<number | null>(null);
  const remaining = useRef(0);
  const started = useRef(0);
  const expired = useRef(false);
  const paused = useRef<Record<PauseReason, boolean>>({ hovered: false, focused: false, hidden: false });
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const idRef = useRef(item.id);
  idRef.current = item.id;

  const pause = useCallback(() => {
    if (timer.current === null) return;
    window.clearTimeout(timer.current);
    timer.current = null;
    remaining.current = Math.max(0, remaining.current - (performance.now() - started.current));
  }, []);

  const resume = useCallback(() => {
    if (!duration || expired.current || timer.current !== null || Object.values(paused.current).some(Boolean))
      return;
    started.current = performance.now();
    // Browsers cap one timeout at a signed 32-bit millisecond value. Long
    // durations are continued in another interval instead of expiring early.
    timer.current = window.setTimeout(
      () => {
        timer.current = null;
        remaining.current = Math.max(0, remaining.current - (performance.now() - started.current));
        if (remaining.current > 0) {
          resume();
        } else {
          expired.current = true;
          onDismissRef.current(idRef.current, 'timeout');
        }
      },
      Math.min(remaining.current, 2_147_483_647),
    );
  }, [duration]);

  const setPause = useCallback(
    (reason: PauseReason, next: boolean) => {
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
    resume();
    return pause;
  }, [item.id, duration, pause, resume]);

  useClientLayoutEffect(
    () => () => {
      const element = root.current;
      const destination = previousFocus.current;
      if (!element || !element.contains(document.activeElement) || !destination) return;
      // Wait until removal is complete and do not override a deliberate focus
      // change made by the host in response to dismissal.
      queueMicrotask(() => {
        if (!element.isConnected && destination.isConnected && document.activeElement === document.body)
          destination.focus();
      });
    },
    [previousFocus],
  );

  const handleBlur = (event: FocusEvent<HTMLLIElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPause('focused', false);
  };

  return (
    <li
      ref={root}
      className={`mp-toast mp-toast--${item.tone ?? 'neutral'}`}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setPause('hovered', true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch') setPause('hovered', false);
      }}
      onFocus={() => setPause('focused', true)}
      onBlur={handleBlur}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        onDismiss(item.id, 'escape');
      }}
    >
      <span className="mp-toast__marker" aria-hidden="true" />
      <div className="mp-toast__body">
        <div className="mp-toast__title">{item.title}</div>
        {item.description && <div className="mp-toast__description">{item.description}</div>}
        {item.action && (
          <button
            type="button"
            className="mp-toast__action"
            onClick={() => {
              item.action?.onClick();
              if (item.action?.dismissOnAction) onDismiss(item.id, 'action');
            }}
          >
            {item.action.label}
          </button>
        )}
      </div>
      <button
        type="button"
        className="mp-toast__close"
        aria-label={item.dismissLabel ?? dismissLabel}
        onClick={() => onDismiss(item.id, 'close')}
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
          <path d="m7 7 10 10M17 7 7 17" />
        </svg>
      </button>
    </li>
  );
}

type Announcement = { text: string; sequence: number };

function ToastContents({
  items,
  onDismiss,
  dismissLabel,
  label,
  placement,
  settings,
  className,
  dir,
  reducedMotion,
}: {
  items: readonly ToastItem[];
  onDismiss: ToastViewportProps['onDismiss'];
  dismissLabel: string;
  label: string;
  placement: NonNullable<ToastViewportProps['placement']>;
  settings: { theme?: string; style: CSSProperties };
  className?: string;
  dir?: 'ltr' | 'rtl';
  reducedMotion: boolean;
}) {
  const previous = useRef(new Map<string, string>());
  const previousFocus = useRef<HTMLElement | null>(null);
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
    <div
      className={['mp-toast-viewport', `mp-toast-viewport--${placement}`, className]
        .filter(Boolean)
        .join(' ')}
      data-mp-theme={settings.theme}
      data-mp-reduced-motion={reducedMotion ? '' : undefined}
      dir={dir}
      style={settings.style}
      onFocusCapture={(event) => {
        const from = event.relatedTarget;
        if (from instanceof HTMLElement && !event.currentTarget.contains(from)) previousFocus.current = from;
      }}
    >
      <div className="mp-toast__sr" role="status" aria-atomic="true">
        <span key={announcements.polite.sequence}>{announcements.polite.text}</span>
      </div>
      <div className="mp-toast__sr" role="alert" aria-atomic="true">
        <span key={announcements.assertive.sequence}>{announcements.assertive.text}</span>
      </div>
      {items.length > 0 && (
        <section className="mp-toast-viewport__region" aria-label={label}>
          <ol className="mp-toast-viewport__list">
            {items.map((item) => (
              <ToastCard
                key={item.id}
                item={item}
                onDismiss={onDismiss}
                dismissLabel={dismissLabel}
                previousFocus={previousFocus}
              />
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

/** A controlled notification stack. Add messages only after the host knows what happened. */
export function ToastViewport({
  items,
  onDismiss,
  label = 'Notifications',
  dismissLabel = 'Dismiss notification',
  placement = 'top-end',
  container,
  dir,
  className,
}: ToastViewportProps) {
  const source = useRef<HTMLSpanElement>(null);
  const [mounted, setMounted] = useState(false);
  const { superellipse, reducedMotion } = useMotion();
  const portal = usePortalSettings(source, mounted);
  useEffect(() => setMounted(true), []);
  const target = mounted ? (container === undefined ? document.body : container) : null;
  const settings = { ...portal, style: { ...cornerStyle(superellipse), ...portal.style } as CSSProperties };
  return (
    <>
      <span ref={source} hidden aria-hidden="true" />
      {target &&
        createPortal(
          <ToastContents
            items={items}
            onDismiss={onDismiss}
            dismissLabel={dismissLabel}
            label={label}
            placement={placement}
            settings={settings}
            className={className}
            dir={dir}
            reducedMotion={reducedMotion}
          />,
          target,
        )}
    </>
  );
}
