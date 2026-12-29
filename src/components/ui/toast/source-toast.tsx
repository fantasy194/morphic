'use client';

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type RefObject,
} from 'react';
import { fillet, onFrame } from '../../../core/index.js';
import { Icon } from '../../../primitives/icon.js';
import { cn } from '../../../lib/utils.js';
import { Ripple, useImpulse, type Impulse } from '../../../motion/impulse.js';
import { FilletPaint } from '../../../primitives/joint-paint.js';
import { useMotion, useSpring } from '../../../motion/provider.js';
import { feedbackKeyboard } from '../../../motion/feedback.js';
import { ToastAnnouncements, useToastCountdown } from './toast-shared.js';
import type { ToastDismissReason, ToastItem } from './toast.js';

export type SourceToastChangeReason = 'trigger' | 'escape' | 'timeout';

export interface SourceToastProps {
  /** The actual notification supplied by the host application. */
  title: string;
  description?: string;
  /** Accessible name of the persistent circular source button. */
  sourceLabel?: string;
  /** Accessible name of the button while the notification is open. */
  dismissLabel?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, reason: SourceToastChangeReason) => void;
  /** Auto-dismiss after this many milliseconds. Zero keeps the toast open. */
  duration?: number;
  /** Change this to replay the same notification while one is already visible. */
  notificationKey?: string | number;
  /** Show the local wave behind the capsule. Disable this over dense content. */
  ripple?: boolean;
  className?: string;
}

export interface SourceToastStackProps {
  /** Confirmed notifications, in arrival order. Items outside the visible area wait in the queue. */
  items: readonly ToastItem[];
  onDismiss: (id: string, reason: ToastDismissReason) => void;
  /** Handle a batch atomically. Without this, onDismiss is called for each item. */
  onDismissAll?: (ids: readonly string[]) => void;
  /** Optional source action; provide a matching sourceLabel. Without it the bell focuses the latest visible item. */
  onSourcePress?: () => void;
  sourceLabel?: string;
  dismissLabel?: string;
  dismissAllLabel?: string;
  label?: string;
  /** Localized accessible count and queue description for the source. */
  countLabel?: (count: number) => string;
  pendingLabel?: (count: number) => string;
  /** Maximum simultaneously visible items; defaults to four. */
  maxVisible?: number;
  /** Auto uses document flow, or the available viewport side for a positioned source. */
  placement?: 'auto' | 'above' | 'below';
  ripple?: boolean;
  className?: string;
}

const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const openToastStack: symbol[] = [];
const sourceButtonClass =
  'mp-source-toast-button mp:pointer-events-auto mp:absolute mp:top-[18px] mp:right-[10px] mp:grid mp:h-control mp:w-control mp:box-border mp:cursor-pointer mp:place-items-center mp:rounded-full mp:border-0 mp:bg-transparent mp:p-0 mp:text-brand-foreground';
const sourceTitleClass =
  'mp-source-toast-title mp:overflow-hidden mp:text-ellipsis mp:whitespace-nowrap mp:text-body mp:font-bold';
const sourceDescriptionClass =
  'mp-source-toast-description mp:overflow-hidden mp:text-ellipsis mp:whitespace-nowrap mp:text-caption mp:font-medium mp:opacity-[0.82]';

/**
 * Form the two flexible sides of the capsule. Each sample is delayed from
 * the source toward the leading edge. The end tangents stay horizontal so
 * the moving band remains joined to the unchanged circular caps.
 */
function waveBand(
  left: number,
  right: number,
  radius: number,
  strength: number,
  sample: (delayMs: number) => number,
) {
  const count = 8;
  const format = (number: number) => Number(number.toFixed(3));
  const points = Array.from({ length: count + 1 }, (_, index) => {
    const position = index / count;
    const raw = index === 0 || index === count ? 0 : sample((1 - position) * 110);
    const displacement = Number.isFinite(raw)
      ? clamp(raw, -1, 1) * strength * Math.sin(position * Math.PI)
      : 0;
    return {
      x: left + (right - left) * position,
      top: 40 - radius - displacement,
      bottom: 40 + radius + displacement,
    };
  });

  const curve = (coordinates: Array<{ x: number; y: number }>) =>
    coordinates
      .slice(0, -1)
      .map((current, index) => {
        const next = coordinates[index + 1];
        const previous = coordinates[index - 1] ?? current;
        const following = coordinates[index + 2] ?? next;
        const step = (next.x - current.x) / 3;
        const startTangent = index === 0 ? 0 : (next.y - previous.y) / 6;
        const endTangent = index === coordinates.length - 2 ? 0 : (following.y - current.y) / 6;
        return `C${format(current.x + step)} ${format(current.y + startTangent)} ${format(next.x - step)} ${format(next.y - endTangent)} ${format(next.x)} ${format(next.y)}`;
      })
      .join(' ');
  const top = points.map(({ x, top: y }) => ({ x, y }));
  const bottom = points.map(({ x, bottom: y }) => ({ x, y })).reverse();
  return `M${format(top[0].x)} ${format(top[0].y)} ${curve(top)} L${format(bottom[0].x)} ${format(bottom[0].y)} ${curve(bottom)} Z`;
}

function useSourceWidth(root: RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState(320);
  useClientLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const next = element.getBoundingClientRect().width;
      if (next > 0 && Number.isFinite(next)) setWidth(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [root]);
  return width;
}

function useSourceEscape(active: boolean, onEscape: () => void) {
  const current = useRef(onEscape);
  useClientLayoutEffect(() => {
    current.current = onEscape;
  });
  // An externally opened notification does not take focus. Escape dismisses
  // the latest notification when another control has not already handled it.
  useEffect(() => {
    if (!active) return;
    const token = Symbol('source-toast');
    openToastStack.push(token);
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || openToastStack.at(-1) !== token) return;
      const active = document.activeElement;
      if (
        active instanceof Element &&
        active.closest(
          'input, textarea, [contenteditable="true"], [role="combobox"], [role="dialog"], [role="menu"], [role="listbox"], dialog[open]',
        )
      )
        return;
      event.preventDefault();
      current.current();
    };
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('keydown', handleEscape);
      const index = openToastStack.indexOf(token);
      if (index !== -1) openToastStack.splice(index, 1);
    };
  }, [active]);
}

// The closed circle begins 32 + 22px from the end. Keep the hit area and
// text anchored to the live container even before ResizeObserver runs.
const capsuleEdge = (progress: number) => `max(0px, calc((100% - 54px) * ${1 - progress}))`;

/** The original horizontal unfurl is shared by the single message and every stack row.
 * A moving row also draws the exact vertical join until it separates from the bell. */
function SourceCapsule({
  width,
  progress,
  pulse,
  interactive,
  y = 0,
}: {
  width: number;
  progress: number;
  pulse: Impulse;
  interactive: boolean;
  y?: number;
}) {
  const { radius: materialRadius, fusionBlur } = useMotion();
  const sourceX = Math.max(32, width - 32);
  const travel = Math.max(0, width - 64) * progress;
  const leftX = sourceX - travel;
  const radius = 22 + progress * 10;
  // The depth of a circular segment decreases as the message unfurls.
  // Solve for the expanded circle radius from its chord and sagitta. This
  // keeps both joins tangent while the waist flattens into a full capsule.
  const phase = clamp((progress - 0.14) / 0.57);
  const tension = 1 - phase * phase * (3 - 2 * phase);
  const depth = radius * 0.72 * tension;
  const filletRadius =
    depth > 0.05
      ? Math.max(4, materialRadius * 0.6, (travel * travel) / (8 * depth) + depth / 2 - radius)
      : 0;
  const bridge = fillet(leftX, 40, radius, sourceX, 40, radius, filletRadius);
  const amount = tension * clamp(travel / (2 * radius));
  const waveStrength = 5.5 * clamp((progress - 0.7) / 0.2);
  const showWave = pulse.active && waveStrength > 0 && !bridge;
  const sourceJointRadius = materialRadius * clamp((70 - Math.abs(y)) / 28);
  const sourceJoint =
    y && sourceJointRadius > 0 ? fillet(sourceX, 40 - y, 22, sourceX, 40, radius, sourceJointRadius) : null;
  return (
    <>
      {sourceJoint && (
        <svg
          data-slot="source-toast-joint"
          className="mp-source-stack-joint"
          viewBox={`0 0 ${width} 80`}
          aria-hidden="true"
          focusable="false"
        >
          <g fill="var(--mp-accent)">
            <FilletPaint
              bridge={sourceJoint}
              first={{ x: sourceX, y: 40 - y }}
              second={{ x: sourceX, y: 40 }}
              blur={fusionBlur}
            />
          </g>
        </svg>
      )}
      <svg
        data-slot="source-toast-art"
        className="mp-source-toast-art"
        viewBox={`0 0 ${width} 80`}
        aria-hidden="true"
        focusable="false"
      >
        <g fill="var(--mp-accent)">
          {bridge ? (
            <FilletPaint
              bridge={bridge}
              first={{ x: leftX, y: 40 }}
              second={{ x: sourceX, y: 40 }}
              blur={amount * fusionBlur}
              release={tension}
            />
          ) : showWave ? (
            <path data-mp-wave="" d={waveBand(leftX, sourceX, radius, waveStrength, pulse.sample)} />
          ) : (
            <rect x={leftX} y={40 - radius} width={travel} height={2 * radius} />
          )}
          <circle className="mp-source-toast-origin" cx={sourceX} cy="40" r={radius} />
          <circle className="mp-source-toast-leading" cx={leftX} cy="40" r={radius} />
        </g>
      </svg>
      <span
        data-slot="source-toast-hover-area"
        className="mp-source-toast-hover-area"
        aria-hidden="true"
        style={{
          left: capsuleEdge(progress),
          top: 40 - radius,
          right: 32 - radius,
          height: radius * 2,
          pointerEvents: interactive ? 'auto' : 'none',
        }}
      />
    </>
  );
}

/**
 * An inline notification that expands from a persistent source button and
 * returns to it on dismissal. The host supplies confirmed notification text.
 */
export function SourceToast(props: SourceToastProps | SourceToastStackProps) {
  return 'items' in props ? <SourceToastStack {...props} /> : <SingleSourceToast {...props} />;
}

function SingleSourceToast({
  title,
  description,
  sourceLabel = 'Show notification',
  dismissLabel = 'Dismiss notification',
  open,
  defaultOpen = false,
  onOpenChange,
  duration = 0,
  notificationKey,
  ripple = true,
  className,
}: SourceToastProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = open ?? internalOpen;
  const { reducedMotion } = useMotion();
  const value = useSpring(isOpen ? 1 : 0, { from: isOpen ? 1 : 0 });
  const progress = clamp(value);
  const revision = JSON.stringify([notificationKey, title, description]);
  const pulse = useImpulse(isOpen, revision);
  const root = useRef<HTMLDivElement>(null);
  const width = useSourceWidth(root);
  const callback = useRef(onOpenChange);
  callback.current = onOpenChange;
  const openRef = useRef(isOpen);
  openRef.current = isOpen;
  const uniqueId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const contentId = `mp-source-toast-content-${uniqueId}`;

  const requestChange = useCallback(
    (next: boolean, reason: SourceToastChangeReason) => {
      if (next === openRef.current) return;
      if (open === undefined) {
        openRef.current = next;
        setInternalOpen(next);
      }
      callback.current?.(next, reason);
    },
    [open],
  );
  // A new notification restarts its own time budget. A pause preserves the remainder.
  const setPause = useToastCountdown({ id: revision, duration }, isOpen, () =>
    requestChange(false, 'timeout'),
  );
  useSourceEscape(isOpen, () => requestChange(false, 'escape'));
  const titleOpacity = clamp((progress - 0.43) / 0.27);
  const descriptionOpacity = clamp((progress - 0.61) / 0.27);

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPause('focused', false);
  };

  return (
    <div
      data-slot="source-toast"
      ref={root}
      className={cn(
        'mp-source-toast mp:pointer-events-none mp:relative mp:h-[80px] mp:w-full mp:min-w-0 mp:max-w-[430px] mp:box-border mp:font-sans mp:text-brand-foreground',
        className,
      )}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
      data-state={isOpen ? 'open' : 'closed'}
      onPointerEnter={() => setPause('hovered', true)}
      onPointerLeave={() => setPause('hovered', false)}
      onFocus={() => setPause('focused', true)}
      onBlur={handleBlur}
      onKeyDown={(event) => {
        if (isOpen && event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          requestChange(false, 'escape');
        }
      }}
    >
      {ripple && pulse.active && <Ripple pulse={pulse} />}
      <SourceCapsule width={width} progress={progress} pulse={pulse} interactive={isOpen} />
      <div
        data-slot="source-toast-content"
        className="mp-source-toast-content mp:pointer-events-none mp:flex mp:min-w-0 mp:flex-col mp:gap-[3px] mp:leading-control"
        aria-hidden="true"
        style={{ left: `calc(${capsuleEdge(progress)} + 15px)`, right: 62 }}
      >
        <span data-slot="source-toast-title" className={sourceTitleClass} style={{ opacity: titleOpacity }}>
          {title}
        </span>
        {description && (
          <span
            data-slot="source-toast-description"
            className={sourceDescriptionClass}
            style={{ opacity: descriptionOpacity }}
          >
            {description}
          </span>
        )}
      </div>
      <button
        data-slot="source-toast-trigger"
        className={sourceButtonClass}
        type="button"
        aria-label={isOpen ? dismissLabel : sourceLabel}
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => requestChange(!isOpen, 'trigger')}
      >
        {isOpen ? <Icon name="x" size={20} /> : <Icon name="bell" size={20} />}
      </button>
      <span
        data-slot="source-toast-announcement"
        id={contentId}
        className="mp-source-toast-sr mp:sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {isOpen && (
          <span key={revision}>
            {title}
            {description ? `. ${description}` : ''}
          </span>
        )}
      </span>
    </div>
  );
}

const stackStep = 72;
const stackBase = 80;
type StackDirection = 'above' | 'below';
type StackRow = { item: ToastItem; present: boolean; index: number };

function useStackSpace(
  root: RefObject<HTMLDivElement | null>,
  count: number,
  maxVisible: number,
  placement: NonNullable<SourceToastStackProps['placement']>,
) {
  const [layout, setLayout] = useState<{ direction: StackDirection; capacity: number; anchored: boolean }>({
    direction: placement === 'above' ? 'above' : 'below',
    capacity: maxVisible,
    anchored: false,
  });
  useClientLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    let stopFrame: (() => void) | null = null;
    const measure = () => {
      const bounds = element.getBoundingClientRect();
      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportBottom = viewportTop + (viewport?.height ?? window.innerHeight);
      let anchored = false;
      for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
        const position = getComputedStyle(ancestor).position;
        if (position === 'fixed' || position === 'absolute' || position === 'sticky') {
          anchored = true;
          break;
        }
      }
      const above = Math.max(0, bounds.top - viewportTop - 12);
      const below = Math.max(0, viewportBottom - bounds.top - stackBase - 12);
      const desired = stackStep * Math.min(count, maxVisible);
      const direction: StackDirection =
        placement !== 'auto'
          ? placement
          : !anchored || below >= desired || below >= above
            ? 'below'
            : 'above';
      // Inline stacks extend the document instead of covering content above
      // the bell. A positioned stack must fit the actual visible side.
      const available =
        anchored || direction === 'above'
          ? direction === 'below'
            ? below
            : above
          : Math.max(0, viewportBottom - viewportTop - stackBase - 24);
      const capacity = Math.min(maxVisible, Math.max(1, Math.floor(available / stackStep)));
      setLayout((previous) =>
        previous.direction === direction && previous.capacity === capacity && previous.anchored === anchored
          ? previous
          : { direction, capacity, anchored },
      );
    };
    const schedule = () => {
      if (stopFrame) return;
      if (typeof window.requestAnimationFrame !== 'function') {
        measure();
        return;
      }
      stopFrame = onFrame(() => {
        const unsubscribe = stopFrame;
        stopFrame = null;
        unsubscribe?.();
        measure();
      });
    };
    measure();
    if (!count) return;
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(element);
    return () => {
      stopFrame?.();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      window.visualViewport?.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('scroll', schedule);
      observer?.disconnect();
    };
  }, [root, count, maxVisible, placement]);
  return layout;
}

function StackToastRow({
  row,
  direction,
  width,
  pulse,
  onDismiss,
  onExited,
  source,
  subscribeSourcePause,
  dismissLabel,
}: {
  row: StackRow;
  direction: StackDirection;
  width: number;
  pulse: Impulse;
  onDismiss: SourceToastStackProps['onDismiss'];
  onExited: (id: string) => void;
  source: RefObject<HTMLButtonElement | null>;
  subscribeSourcePause: (listener: (paused: boolean) => void) => () => void;
  dismissLabel: string;
}) {
  const { item, present, index } = row;
  const root = useRef<HTMLLIElement>(null);
  const [focused, setFocused] = useState(false);
  const value = useSpring(present ? 1 : 0, { from: 0, immediate: focused && present });
  const targetY = (direction === 'below' ? 1 : -1) * (index + 1) * stackStep;
  const y = useSpring(present ? targetY : 0, { from: 0, precision: 0.05, immediate: focused && present });
  const progress = clamp(value);
  const setPause = useToastCountdown(item, present, onDismiss);
  useClientLayoutEffect(
    () => subscribeSourcePause((paused) => setPause('source', paused)),
    [setPause, subscribeSourcePause],
  );
  useClientLayoutEffect(() => {
    if (!present && root.current?.contains(document.activeElement)) source.current?.focus();
  }, [present, source]);
  useEffect(() => {
    if (!present && Math.abs(value) < 0.001 && Math.abs(y) < 0.1) onExited(item.id);
  }, [present, value, y, item.id, onExited]);

  const contentOpacity = clamp((progress - 0.43) / 0.27);
  const handleBlur = (event: FocusEvent<HTMLLIElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocused(false);
      setPause('focused', false);
    }
  };
  return (
    <li
      data-slot="source-toast-item"
      ref={root}
      className="mp-source-stack-row"
      data-state={present ? 'open' : 'closing'}
      data-toast-id={item.id}
      data-ready={present && progress > 0.45 ? '' : undefined}
      aria-hidden={present ? undefined : 'true'}
      style={{ transform: `translateY(${y}px)` }}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setPause('hovered', true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'touch') setPause('hovered', false);
      }}
      onFocus={() => {
        setFocused(true);
        setPause('focused', true);
      }}
      onBlur={handleBlur}
      onKeyDown={(event) => {
        if (present && event.key === 'Escape' && !event.defaultPrevented) {
          event.preventDefault();
          event.stopPropagation();
          onDismiss(item.id, 'escape');
        }
      }}
    >
      <SourceCapsule
        width={width}
        progress={progress}
        pulse={pulse}
        y={y}
        interactive={present && progress > 0.45}
      />
      <div
        data-slot="source-toast-content"
        className="mp-source-stack-content mp:pointer-events-none mp:flex mp:min-w-0 mp:items-center mp:gap-1.5 mp:leading-[1.25]"
        style={{ left: `calc(${capsuleEdge(progress)} + 18px)`, right: 56, opacity: contentOpacity }}
      >
        {item.tone === 'success' && <Icon name="check" size={16} />}
        {item.tone === 'warning' && <Icon name="triangle-alert" size={16} />}
        {item.tone === 'danger' && <Icon name="circle-x" size={16} />}
        <div
          data-slot="source-toast-copy"
          className="mp-source-stack-copy mp:flex mp:min-w-0 mp:flex-1 mp:flex-col mp:items-start mp:gap-[3px]"
        >
          <span data-slot="source-toast-title" className={sourceTitleClass}>
            {item.title}
          </span>
          {item.description && (
            <span data-slot="source-toast-description" className={sourceDescriptionClass}>
              {item.description}
            </span>
          )}
        </div>
        {item.action && (
          <button
            data-slot="source-toast-action"
            type="button"
            className="mp-source-stack-action"
            tabIndex={present ? undefined : -1}
            onClick={() => {
              if (!present) return;
              item.action?.onClick();
              if (item.action?.dismissOnAction) onDismiss(item.id, 'action');
            }}
          >
            {item.action.label}
          </button>
        )}
      </div>
      <button
        data-slot="source-toast-close"
        type="button"
        className={cn(sourceButtonClass, 'mp-source-stack-close')}
        aria-label={item.dismissLabel ?? `${dismissLabel}: ${item.title}`}
        tabIndex={present ? undefined : -1}
        style={{ opacity: contentOpacity, pointerEvents: present && progress > 0.45 ? 'auto' : 'none' }}
        onClick={() => {
          if (present) onDismiss(item.id, 'close');
        }}
      >
        <Icon name="x" size={20} />
      </button>
    </li>
  );
}

function SourceToastStack({
  items,
  onDismiss,
  onDismissAll,
  onSourcePress,
  sourceLabel = 'Focus notifications',
  dismissLabel = 'Dismiss notification',
  dismissAllLabel = 'Clear all',
  label = 'Notifications',
  countLabel = (count) => `${count} notification${count === 1 ? '' : 's'}`,
  pendingLabel = (count) => `${count} more notification${count === 1 ? '' : 's'} waiting`,
  maxVisible = 4,
  placement = 'auto',
  ripple = true,
  className,
}: SourceToastStackProps) {
  const limit = Number.isSafeInteger(maxVisible) && maxVisible > 0 ? maxVisible : 4;
  const root = useRef<HTMLDivElement>(null);
  const source = useRef<HTMLButtonElement>(null);
  const clear = useRef<HTMLButtonElement>(null);
  const { reducedMotion } = useMotion();
  const { direction, capacity, anchored } = useStackSpace(root, items.length, limit, placement);
  const visibleItems = useMemo(() => items.slice(0, capacity), [items, capacity]);
  const [rows, setRows] = useState<StackRow[]>(() =>
    visibleItems.map((item, index) => ({ item, index, present: true })),
  );
  const width = useSourceWidth(root);
  const sourcePause = useRef({ hovered: false, focused: false });
  const sourceListeners = useRef(new Set<(paused: boolean) => void>());
  const [arrival, setArrival] = useState(0);
  const previousIds = useRef(new Set(items.map((item) => item.id)));
  const listId = `mp-source-stack-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const pendingId = `${listId}-pending`;
  const countId = `${listId}-count`;
  const pending = Math.max(0, items.length - visibleItems.length);
  const pulse = useImpulse(items.length > 0, arrival);
  const setSourcePause = useCallback((reason: 'hovered' | 'focused', value: boolean) => {
    if (sourcePause.current[reason] === value) return;
    const before = sourcePause.current.hovered || sourcePause.current.focused;
    sourcePause.current[reason] = value;
    const after = sourcePause.current.hovered || sourcePause.current.focused;
    if (before !== after) for (const listener of [...sourceListeners.current]) listener(after);
  }, []);
  const subscribeSourcePause = useCallback((listener: (paused: boolean) => void) => {
    sourceListeners.current.add(listener);
    listener(sourcePause.current.hovered || sourcePause.current.focused);
    return () => {
      sourceListeners.current.delete(listener);
    };
  }, []);

  useClientLayoutEffect(() => {
    const nextIds = new Set(items.map((item) => item.id));
    if (items.some((item) => !previousIds.current.has(item.id))) setArrival((value) => value + 1);
    previousIds.current = nextIds;
  }, [items]);
  useClientLayoutEffect(() => {
    setRows((previous) => {
      const ids = new Set(visibleItems.map((item) => item.id));
      const old = new Map(previous.map((row) => [row.item.id, row]));
      // New arrivals stay nearest the source, pushing older capsules away.
      // This lets both travel together instead of passing through one another.
      const order = direction === 'below' ? [...visibleItems].reverse() : visibleItems;
      const next = order.map((item, position) => ({
        item,
        index: direction === 'below' ? position : visibleItems.length - 1 - position,
        present: true,
      }));
      // Keep a full visible batch returning to the source, while bounding
      // retained paint when many updates arrive before earlier exits settle.
      const outgoing = previous.filter((row) => !ids.has(row.item.id)).slice(-capacity);
      for (const row of outgoing) next.push({ ...row, present: false });
      if (
        next.length === previous.length &&
        next.every((row, index) => {
          const before = previous[index];
          return before.item === row.item && before.index === row.index && before.present === row.present;
        })
      )
        return previous;
      // Preserve the existing key across a remove-and-reinsert before exit settles.
      return next.map((row) =>
        old.get(row.item.id)?.present === row.present &&
        old.get(row.item.id)?.index === row.index &&
        old.get(row.item.id)?.item === row.item
          ? old.get(row.item.id)!
          : row,
      );
    });
  }, [visibleItems, capacity, direction]);
  const removeExited = useCallback((id: string) => {
    setRows((current) =>
      current.some((row) => row.item.id === id && !row.present)
        ? current.filter((row) => row.item.id !== id || row.present)
        : current,
    );
  }, []);

  const hasItems = items.length > 0;
  useClientLayoutEffect(() => {
    const button = clear.current;
    if (!hasItems || !button) return;
    return () => {
      if (document.activeElement !== button) return;
      queueMicrotask(() => {
        if (!button.isConnected && source.current?.isConnected && document.activeElement === document.body)
          source.current.focus();
      });
    };
  }, [hasItems]);
  useSourceEscape(hasItems, () => {
    const latest = visibleItems.at(-1);
    if (latest) onDismiss(latest.id, 'escape');
  });

  // The surrounding layout follows the same spring as the moving capsules,
  // so content below is not displaced in a single jump on arrival or exit.
  const targetHeight =
    direction === 'below' && !anchored ? stackBase + visibleItems.length * stackStep : stackBase;
  const animatedHeight = useSpring(targetHeight, { from: stackBase, precision: 0.05 });
  const height = Math.max(stackBase, animatedHeight);
  return (
    <div
      data-slot="source-toast-stack"
      ref={root}
      className={cn(
        'mp-source-toast-stack mp:pointer-events-none mp:relative mp:w-full mp:min-w-0 mp:max-w-[430px] mp:box-border mp:font-sans mp:text-brand-foreground',
        className,
      )}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      data-placement={direction}
      data-visible-count={visibleItems.length}
      data-pending-count={pending}
      style={{ height }}
      onKeyDown={(event) => {
        if (
          event.defaultPrevented ||
          event.key !== 'Escape' ||
          !hasItems ||
          (event.target !== source.current && event.target !== clear.current)
        )
          return;
        const latest = visibleItems.at(-1);
        if (!latest) return;
        event.preventDefault();
        event.stopPropagation();
        onDismiss(latest.id, 'escape');
      }}
    >
      {ripple && pulse.active && <Ripple pulse={pulse} />}
      <ToastAnnouncements items={visibleItems} className="mp-source-toast-sr mp:sr-only" />
      <ol data-slot="source-toast-list" id={listId} className="mp-source-stack-list" aria-label={label}>
        {rows.map((row) => (
          <StackToastRow
            key={row.item.id}
            row={row}
            direction={direction}
            width={width}
            pulse={pulse}
            onDismiss={onDismiss}
            onExited={removeExited}
            source={source}
            subscribeSourcePause={subscribeSourcePause}
            dismissLabel={dismissLabel}
          />
        ))}
      </ol>
      <svg
        data-slot="source-toast-source-paint"
        className="mp-source-stack-source-paint"
        viewBox="0 0 64 80"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="32" cy="40" r="22" fill="var(--mp-accent)" />
      </svg>
      {hasItems && (
        <button
          data-slot="source-toast-clear"
          ref={clear}
          type="button"
          className="mp-source-stack-clear"
          onClick={(event) => {
            const button = event.currentTarget;
            const wasFocused = document.activeElement === button;
            if (onDismissAll) onDismissAll(items.map((item) => item.id));
            else for (const item of items) onDismiss(item.id, 'close');
            if (wasFocused)
              queueMicrotask(() => {
                if (
                  !button.isConnected &&
                  source.current?.isConnected &&
                  document.activeElement === document.body
                )
                  source.current.focus();
              });
          }}
        >
          {dismissAllLabel}
        </button>
      )}
      <button
        data-slot="source-toast-trigger"
        ref={source}
        type="button"
        className={cn(
          sourceButtonClass,
          'mp-source-stack-source',
          !hasItems && onSourcePress && 'mp-source-stack-source--labeled',
        )}
        aria-label={sourceLabel}
        aria-disabled={hasItems || onSourcePress ? undefined : 'true'}
        aria-expanded={hasItems}
        aria-controls={listId}
        aria-describedby={hasItems ? `${countId}${pending ? ` ${pendingId}` : ''}` : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') setSourcePause('hovered', true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'touch') setSourcePause('hovered', false);
        }}
        onFocus={() => setSourcePause('focused', true)}
        onBlur={() => setSourcePause('focused', false)}
        onClick={() => {
          if (onSourcePress) {
            onSourcePress();
            return;
          }
          if (!hasItems) return;
          const rows = root.current?.querySelectorAll<HTMLLIElement>(
            '.mp-source-stack-row[data-state="open"]',
          );
          const nearest = rows && (direction === 'below' ? rows[0] : rows[rows.length - 1]);
          nearest?.querySelector<HTMLButtonElement>('.mp-source-stack-close')?.focus();
        }}
      >
        {!hasItems && onSourcePress && (
          <span data-slot="source-toast-source-label" className="mp-source-stack-source-label">
            {sourceLabel}
          </span>
        )}
        <Icon name="bell" size={20} />
      </button>
      {hasItems && (
        <span data-slot="source-toast-count" className="mp-source-stack-count" aria-hidden="true">
          {items.length > 99 ? '99+' : items.length}
        </span>
      )}
      {hasItems && (
        <span
          data-slot="source-toast-accessible-count"
          id={countId}
          className="mp-source-toast-sr mp:sr-only"
        >
          {countLabel(items.length)}
        </span>
      )}
      {pending > 0 && (
        <span
          data-slot="source-toast-accessible-pending"
          id={pendingId}
          className="mp-source-toast-sr mp:sr-only"
        >
          {pendingLabel(pending)}
        </span>
      )}
    </div>
  );
}
