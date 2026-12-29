'use client';

import {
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
import { cornerStyle } from '../../../lib/geometry/corners.js';
import { Icon } from '../../../primitives/icon.js';
import { cn } from '../../../lib/utils.js';
import { useMotion } from '../../../motion/provider.js';
import { usePortalSettings } from '../../../hooks/portal-settings.js';
import { ToastAnnouncements, useToastCountdown } from './toast-shared.js';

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
  const setPause = useToastCountdown(item, true, onDismiss);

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
      data-slot="toast"
      ref={root}
      className={cn(
        'mp-toast',
        `mp-toast--${item.tone ?? 'neutral'}`,
        'mp:flex mp:box-border mp:[min-inline-size:0] mp:items-start mp:gap-[11px] mp:border mp:border-floating-border mp:bg-popover mp:p-3.5',
      )}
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
      <span
        data-slot="toast-marker"
        className="mp-toast__marker mp:[margin-block-start:1px] mp:size-[18px] mp:flex-none"
        aria-hidden="true"
      >
        {item.tone === 'success' ? (
          <Icon name="circle-check" size={18} />
        ) : item.tone === 'warning' ? (
          <Icon name="triangle-alert" size={18} />
        ) : item.tone === 'danger' ? (
          <Icon name="circle-x" size={18} />
        ) : (
          <Icon name="bell" size={18} />
        )}
      </span>
      <div
        data-slot="toast-body"
        className="mp-toast__body mp:[min-inline-size:0] mp:flex-1 mp:wrap-anywhere"
      >
        <div data-slot="toast-title" className="mp-toast__title mp:text-body mp:leading-label mp:font-bold">
          {item.title}
        </div>
        {item.description && (
          <div
            data-slot="toast-description"
            className="mp-toast__description mp:[margin-block-start:3px] mp:text-label mp:leading-label mp:text-muted-foreground"
          >
            {item.description}
          </div>
        )}
        {item.action && (
          <button
            data-slot="toast-action"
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
        data-slot="toast-close"
        type="button"
        className="mp-toast__close"
        aria-label={item.dismissLabel ?? dismissLabel}
        onClick={() => onDismiss(item.id, 'close')}
      >
        <Icon name="x" size={16} />
      </button>
    </li>
  );
}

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
  const previousFocus = useRef<HTMLElement | null>(null);

  return (
    <div
      data-slot="toast-viewport"
      className={cn(
        'mp-toast-viewport',
        `mp-toast-viewport--${placement}`,
        'mp:pointer-events-none mp:fixed mp:z-[1000] mp:font-sans mp:text-foreground',
        className,
      )}
      data-mp-theme={settings.theme}
      data-mp-reduced-motion={reducedMotion ? '' : undefined}
      dir={dir}
      style={settings.style}
      onFocusCapture={(event) => {
        const from = event.relatedTarget;
        if (from instanceof HTMLElement && !event.currentTarget.contains(from)) previousFocus.current = from;
      }}
    >
      <ToastAnnouncements items={items} className="mp-toast__sr mp:sr-only" />
      {items.length > 0 && (
        <section
          data-slot="toast-region"
          className="mp-toast-viewport__region mp:block mp:[inline-size:100%]"
          aria-label={label}
        >
          <ol
            data-slot="toast-list"
            className="mp-toast-viewport__list mp:pointer-events-auto mp:m-0 mp:grid mp:box-border mp:[inline-size:100%] mp:list-none mp:gap-2.5 mp:overflow-y-auto mp:p-3"
          >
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
  const target = mounted ? (container === undefined ? document.body : container) : null;
  // An empty or disabled viewport has no visible surface to synchronize.
  const portal = usePortalSettings(source, !!target && items.length > 0);
  useEffect(() => setMounted(true), []);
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
            dir={dir ?? portal.dir}
            reducedMotion={reducedMotion}
          />,
          target,
        )}
    </>
  );
}
