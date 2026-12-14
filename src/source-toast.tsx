'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent } from 'react';
import { fillet } from './core/index.js';
import { JointPaint } from './joint-paint.js';
import { useMotion, useSpring } from './motion.js';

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
  /** Change this for a new notification while one is already visible. */
  notificationKey?: string | number;
  className?: string;
}

const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const openToastStack: symbol[] = [];

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="M18 8.9a6 6 0 0 0-12 0c0 4.5-1.5 5-2 6.6h16c-.5-1.6-2-2.1-2-6.6ZM10 18.3a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path d="m7 7 10 10M17 7 7 17" />
    </svg>
  );
}

/**
 * An inline notification that expands from a persistent source button and
 * returns to it on dismissal. The host supplies confirmed notification text.
 */
export function SourceToast({
  title,
  description,
  sourceLabel = 'Show notification',
  dismissLabel = 'Dismiss notification',
  open,
  defaultOpen = false,
  onOpenChange,
  duration = 0,
  notificationKey,
  className,
}: SourceToastProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = open ?? internalOpen;
  const { fusionBlur, radius: materialRadius } = useMotion();
  const value = useSpring(isOpen ? 1 : 0, { from: isOpen ? 1 : 0 });
  const progress = clamp(value);
  const [width, setWidth] = useState(320);
  const root = useRef<HTMLDivElement>(null);
  const callback = useRef(onOpenChange);
  callback.current = onOpenChange;
  const openRef = useRef(isOpen);
  openRef.current = isOpen;
  const remaining = useRef(0);
  const expired = useRef(false);
  const timeout = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const timeoutRef = useRef(timeout);
  timeoutRef.current = timeout;
  const timer = useRef<number | null>(null);
  const started = useRef(0);
  const paused = useRef({ hovered: false, focused: false, hidden: false });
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
  const requestRef = useRef(requestChange);
  requestRef.current = requestChange;

  const pauseTimer = useCallback(() => {
    if (timer.current === null) return;
    window.clearTimeout(timer.current);
    timer.current = null;
    if (!expired.current) {
      remaining.current = Math.max(0, remaining.current - (performance.now() - started.current));
    }
  }, []);
  const resumeTimer = useCallback(() => {
    if (
      !openRef.current ||
      timeoutRef.current === 0 ||
      paused.current.hovered ||
      paused.current.focused ||
      paused.current.hidden ||
      expired.current ||
      timer.current !== null
    )
      return;
    started.current = performance.now();
    timer.current = window.setTimeout(() => {
      timer.current = null;
      remaining.current = 0;
      expired.current = true;
      requestRef.current(false, 'timeout');
    }, remaining.current);
  }, []);
  const setPause = useCallback(
    (reason: keyof typeof paused.current, next: boolean) => {
      if (paused.current[reason] === next) return;
      paused.current[reason] = next;
      if (next) pauseTimer();
      else resumeTimer();
    },
    [pauseTimer, resumeTimer],
  );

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
  }, []);

  useEffect(() => {
    const update = () => setPause('hidden', document.visibilityState === 'hidden');
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [setPause]);

  // An externally opened notification does not take focus. Escape dismisses
  // the latest notification when another control has not already handled it.
  useEffect(() => {
    if (!isOpen) return;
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
      requestRef.current(false, 'escape');
    };
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('keydown', handleEscape);
      const index = openToastStack.indexOf(token);
      if (index !== -1) openToastStack.splice(index, 1);
    };
  }, [isOpen]);

  // A new event restarts the budget. Pausing retains the remaining time.
  useEffect(() => {
    remaining.current = timeout;
    expired.current = false;
    resumeTimer();
    return pauseTimer;
  }, [isOpen, timeout, notificationKey, pauseTimer, resumeTimer]);

  const sourceX = Math.max(32, width - 32);
  const travel = Math.max(0, width - 64) * progress;
  const leftX = sourceX - travel;
  const radius = 22 + progress * 10;
  const leftEdge = Math.max(0, leftX - radius);
  const titleOpacity = clamp((progress - 0.43) / 0.27);
  const descriptionOpacity = clamp((progress - 0.61) / 0.27);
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

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPause('focused', false);
  };

  return (
    <div
      ref={root}
      className={['mp-source-toast', className].filter(Boolean).join(' ')}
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
      <span
        className="mp-source-toast-hover-area"
        aria-hidden="true"
        style={{
          left: leftEdge,
          top: 40 - radius,
          width: sourceX + radius - leftEdge,
          height: radius * 2,
          pointerEvents: isOpen ? 'auto' : 'none',
        }}
      />
      <svg className="mp-source-toast-art" viewBox={`0 0 ${width} 80`} aria-hidden="true" focusable="false">
        <g fill="var(--mp-accent)">
          <JointPaint
            x={(leftX + sourceX) / 2}
            y={40}
            ux={1}
            uy={0}
            span={Math.min(56, travel * 0.48)}
            sigma={bridge ? amount * fusionBlur : 0}
            bounds={{ x: -16, y: -12, width: width + 32, height: 104 }}
          >
            <circle className="mp-source-toast-origin" cx={sourceX} cy="40" r={radius} />
            <circle className="mp-source-toast-leading" cx={leftX} cy="40" r={radius} />
            {bridge ? (
              <path data-mp-bridge="" d={bridge.d} />
            ) : (
              <rect x={leftX} y={40 - radius} width={travel} height={2 * radius} />
            )}
          </JointPaint>
        </g>
      </svg>
      <div className="mp-source-toast-content" aria-hidden="true" style={{ left: leftEdge + 15, right: 62 }}>
        <span className="mp-source-toast-title" style={{ opacity: titleOpacity }}>
          {title}
        </span>
        {description && (
          <span className="mp-source-toast-description" style={{ opacity: descriptionOpacity }}>
            {description}
          </span>
        )}
      </div>
      <button
        className="mp-source-toast-button"
        type="button"
        aria-label={isOpen ? dismissLabel : sourceLabel}
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={() => requestChange(!isOpen, 'trigger')}
      >
        {isOpen ? <CloseIcon /> : <BellIcon />}
      </button>
      <span id={contentId} className="mp-source-toast-sr" role="status" aria-live="polite" aria-atomic="true">
        {isOpen && (
          <span key={notificationKey}>
            {title}
            {description ? `. ${description}` : ''}
          </span>
        )}
      </span>
    </div>
  );
}
