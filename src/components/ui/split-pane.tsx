'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useMotion, useSpring } from '../../motion/provider.js';
import { ActivityProvider } from '../../hooks/activity.js';
import { cn } from '../../lib/utils.js';
import { MaterialOutline } from '../../primitives/material-outline.js';
import { cornerStyle } from '../../lib/geometry/corners.js';

type PaneProps = Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'id'>;
type SecondaryPaneProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'>;
const useLayout = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface SplitPaneProps extends Omit<ComponentPropsWithoutRef<'div'>, 'children'> {
  /** Name of the primary pane, announced on its separator. */
  label: string;
  primary: ReactNode;
  /** Set to null to unmount the detail and retain the previous split size. */
  secondary?: ReactNode;
  /**
   * Control a retained detail. Closing immediately disables interaction and
   * reports inactivity while the shared spring settles; reduced motion is immediate.
   */
  secondaryOpen?: boolean;
  /** Horizontal places the panes side by side; vertical stacks them. */
  orientation?: 'horizontal' | 'vertical';
  /** Paint and clip the frame to a shared superellipse outline. */
  bordered?: boolean;
  /** The outlined frame's corner radius in CSS pixels. Defaults to 16. */
  radius?: number;
  /** Primary pane size as a percentage of the space excluding the handle. */
  size?: number;
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  /** Keyboard increment in percentage points. Shift multiplies it by ten. */
  step?: number;
  onSizeChange?: (size: number) => void;
  disabled?: boolean;
  primaryProps?: PaneProps;
  secondaryProps?: SecondaryPaneProps;
}

type Drag = {
  pointerId: number;
  start: number;
  coordinate: number;
  extent: number;
  sign: number;
  last: number;
  orientation: 'horizontal' | 'vertical';
};
const finite = (value: number | undefined, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Two independently composed panes with a keyboard and pointer operable separator. */
export function SplitPane({
  label,
  primary,
  secondary,
  secondaryOpen = true,
  orientation = 'horizontal',
  bordered = false,
  radius = 16,
  size,
  defaultSize = 50,
  minSize = 15,
  maxSize = 85,
  step = 1,
  onSizeChange,
  disabled = false,
  primaryProps,
  secondaryProps,
  className,
  style,
  ...props
}: SplitPaneProps) {
  const min = clamp(finite(minSize, 15), 0, 100);
  const motion = useMotion();
  const max = clamp(finite(maxSize, 85), min, 100);
  const increment = Math.max(0.01, Math.abs(finite(step, 1)));
  const [ownSize, setOwnSize] = useState(() => finite(defaultSize, 50));
  const current = clamp(finite(size, ownSize), min, max);
  const controlled = size !== undefined;
  const valueRef = useRef(current);
  valueRef.current = current;
  const expandedSize = useRef(current > 0 ? current : clamp(finite(defaultSize, 50) || 50, min, max));
  if (current > 0) expandedSize.current = current;
  const root = useRef<HTMLDivElement>(null);
  const primaryPane = useRef<HTMLDivElement>(null);
  const secondaryPane = useRef<HTMLDivElement>(null);
  const hadFocusAtClose = useRef(false);
  const separatorHadFocus = useRef(false);
  const handle = useRef<HTMLDivElement>(null);
  const handleMeasure = useRef<HTMLSpanElement>(null);
  const drag = useRef<Drag | null>(null);
  const [resizing, setResizing] = useState(false);
  const primaryId = useId();
  const hasSecondary = secondary !== undefined && secondary !== null && secondary !== false;
  const showingSecondary = hasSecondary && secondaryOpen;
  const [focusedWhileOpening, setFocusedWhileOpening] = useState(false);
  // Removing secondary is still immediate; the spring only represents an
  // explicitly opened or closed detail that remains in the React tree.
  const openProgress = useSpring(secondaryOpen ? 1 : 0, {
    immediate: !hasSecondary || (secondaryOpen && focusedWhileOpening),
    precision: 0.001,
  });
  const progress = clamp(openProgress, 0, 1);
  const transitioning = hasSecondary && openProgress !== (secondaryOpen ? 1 : 0);
  const settledClosed = hasSecondary && !secondaryOpen && openProgress === 0;
  const interactive = showingSecondary;
  const [metrics, setMetrics] = useState<{ detail: number; handle: number }>();

  useLayout(() => {
    if (!secondaryOpen) setFocusedWhileOpening(false);
  }, [secondaryOpen]);

  useLayout(() => {
    const frame = root.current;
    const grip = handleMeasure.current;
    if (!hasSecondary || !frame || !grip) return;
    const measure = () => {
      const style = getComputedStyle(frame);
      const horizontal = orientation === 'horizontal';
      const length = horizontal ? frame.clientWidth : frame.clientHeight;
      const padding = horizontal
        ? parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
        : parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      const gap = parseFloat(horizontal ? style.columnGap : style.rowGap) || 0;
      const gripSize = horizontal ? grip.offsetWidth : grip.offsetHeight;
      const extent = Math.max(0, ((length - (padding || 0) - gap * 2 - gripSize) * (100 - current)) / 100);
      setMetrics((previous) =>
        previous?.detail === extent && previous.handle === gripSize
          ? previous
          : { detail: extent, handle: gripSize },
      );
    };
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    resize?.observe(frame);
    resize?.observe(grip);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      resize?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [current, hasSecondary, orientation]);

  useLayout(() => {
    // Capture focus before this layout effect is replaced on a closing commit.
    return () => {
      hadFocusAtClose.current = Boolean(
        secondaryPane.current?.contains(document.activeElement) ||
        handle.current === document.activeElement ||
        (separatorHadFocus.current && document.activeElement === document.body),
      );
    };
  }, [showingSecondary]);

  useLayout(() => {
    const grip = handle.current;
    if (grip) {
      if (!interactive) grip.setAttribute('inert', '');
      else grip.removeAttribute('inert');
    }
    const node = secondaryPane.current;
    if (!node) return;
    // Set the DOM attribute directly: React 18 and 19 serialize inert
    // differently, but both must disable the retained panel before paint.
    if (!interactive || current === 100) node.setAttribute('inert', '');
    else if (!secondaryProps?.inert) node.removeAttribute('inert');
  }, [interactive, current, hasSecondary, secondaryProps?.inert]);
  useLayout(() => {
    if (
      !showingSecondary &&
      hadFocusAtClose.current &&
      (document.activeElement === document.body ||
        handle.current === document.activeElement ||
        secondaryPane.current?.contains(document.activeElement))
    ) {
      primaryPane.current?.focus({ preventScroll: true });
    }
    if (!showingSecondary) separatorHadFocus.current = false;
    hadFocusAtClose.current = false;
  }, [showingSecondary]);

  const change = (candidate: number) => {
    // Avoid noisy fractions while preserving sub-percent keyboard steps.
    const next = clamp(Math.round(candidate * 1000) / 1000, min, max);
    if (next === valueRef.current) return;
    if (!controlled) {
      valueRef.current = next;
      setOwnSize(next);
    }
    onSizeChange?.(next);
  };

  const finish = (cancelled: boolean, target: HTMLDivElement | null) => {
    const active = drag.current;
    if (!active) return;
    drag.current = null;
    setResizing(false);
    if (cancelled && (active.last !== active.start || valueRef.current !== active.start))
      change(active.start);
    if (target?.hasPointerCapture(active.pointerId)) target.releasePointerCapture(active.pointerId);
  };

  useLayout(() => {
    if (drag.current && (!showingSecondary || disabled || drag.current.orientation !== orientation)) {
      finish(true, handle.current);
    }
  }, [showingSecondary, disabled, orientation]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (
      !interactive ||
      transitioning ||
      disabled ||
      drag.current ||
      !event.isPrimary ||
      (event.pointerType === 'mouse' && event.button !== 0)
    )
      return;
    const frame = root.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    const handle = event.currentTarget.getBoundingClientRect();
    const extent = orientation === 'horizontal' ? rect.width - handle.width : rect.height - handle.height;
    if (extent <= 0) return;
    const sign = orientation === 'horizontal' && getComputedStyle(frame).direction === 'rtl' ? -1 : 1;
    drag.current = {
      pointerId: event.pointerId,
      start: current,
      coordinate: orientation === 'horizontal' ? event.clientX : event.clientY,
      extent,
      sign,
      last: current,
      orientation,
    };
    setResizing(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const active = drag.current;
    if (!interactive || !active || active.pointerId !== event.pointerId) return;
    const coordinate = orientation === 'horizontal' ? event.clientX : event.clientY;
    active.last = clamp(
      active.start + ((coordinate - active.coordinate) / active.extent) * 100 * active.sign,
      min,
      max,
    );
    change(active.last);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && drag.current) {
      event.preventDefault();
      finish(true, event.currentTarget);
      return;
    }
    if (!interactive || disabled) return;
    let next: number | undefined;
    const amount = increment * (event.shiftKey ? 10 : 1);
    if (event.key === 'Enter' && min === 0) next = current === 0 ? expandedSize.current : 0;
    else if (event.key === 'Home') next = min;
    else if (event.key === 'End') next = max;
    else if (orientation === 'vertical' && event.key === 'ArrowDown') next = current + amount;
    else if (orientation === 'vertical' && event.key === 'ArrowUp') next = current - amount;
    else if (orientation === 'horizontal' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const rtl = root.current && getComputedStyle(root.current).direction === 'rtl';
      next = current + (event.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1) * amount;
    }
    if (next === undefined) return;
    event.preventDefault();
    change(next);
  };

  const detailShare = (100 - current) * progress;
  const gripTrack =
    progress === 1 ? 'var(--mp-split-handle-size, 12px)' : `${(metrics?.handle ?? 12) * progress}px`;
  const grid = `minmax(0, ${100 - detailShare}fr) ${gripTrack} minmax(0, ${detailShare}fr)`;
  const frameRadius = Number.isFinite(radius) ? Math.max(0, radius) : 16;
  const rootStyle: CSSProperties = {
    ...(bordered
      ? {
          ...cornerStyle(motion.superellipse),
          '--mp-frame-radius': `${frameRadius}px`,
        }
      : {}),
    ...style,
    ...(hasSecondary && orientation === 'horizontal' ? { gridTemplateColumns: grid } : {}),
    ...(hasSecondary && orientation === 'vertical' ? { gridTemplateRows: grid } : {}),
  };
  const { className: primaryClassName, ...restPrimary } = primaryProps ?? {};
  const {
    className: secondaryClassName,
    style: secondaryStyle,
    onFocusCapture: onSecondaryFocusCapture,
    ...restSecondary
  } = secondaryProps ?? {};
  const detailStyle: CSSProperties = {
    ...secondaryStyle,
    ...(transitioning && metrics && orientation === 'horizontal' ? { width: metrics.detail } : {}),
    ...(transitioning && metrics && orientation === 'vertical' ? { height: metrics.detail } : {}),
  };
  return (
    <div
      data-slot="split-pane"
      {...props}
      ref={root}
      className={cn('mp-split-pane mp:grid mp:box-border mp:min-h-0 mp:min-w-0', className)}
      data-orientation={orientation}
      data-mp-bordered={bordered ? '' : undefined}
      data-mp-reduced={motion.reducedMotion || undefined}
      data-single={!hasSecondary || undefined}
      data-transitioning={transitioning || undefined}
      data-secondary-open={showingSecondary || undefined}
      style={rootStyle}
    >
      <div
        data-slot="split-pane-primary"
        {...restPrimary}
        ref={primaryPane}
        id={primaryId}
        role={restPrimary.role ?? 'region'}
        aria-label={
          restPrimary['aria-label'] ?? ((restPrimary.role ?? 'region') === 'region' ? label : undefined)
        }
        tabIndex={restPrimary.tabIndex ?? -1}
        hidden={showingSecondary && current === 0 && !transitioning}
        className={cn('mp-split-pane__pane mp-split-pane__primary mp:min-h-0 mp:min-w-0', primaryClassName)}
      >
        {primary}
      </div>
      {hasSecondary && (
        <div
          data-slot="split-pane-handle"
          ref={handle}
          className="mp-split-pane__handle mp:relative mp:flex mp:h-full mp:min-h-0 mp:w-full mp:min-w-0 mp:cursor-col-resize mp:touch-none mp:select-none mp:items-center mp:justify-center mp:overflow-clip"
          role="separator"
          tabIndex={disabled || !interactive ? -1 : 0}
          aria-hidden={!interactive || undefined}
          aria-label={label}
          aria-controls={primaryId}
          aria-orientation={orientation === 'horizontal' ? 'vertical' : 'horizontal'}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={current}
          aria-valuetext={`${current}%`}
          aria-disabled={disabled || undefined}
          data-resizing={resizing || undefined}
          data-inactive={!interactive || transitioning || undefined}
          data-collapsed={settledClosed || undefined}
          onFocus={() => {
            separatorHadFocus.current = true;
            if (showingSecondary && transitioning) setFocusedWhileOpening(true);
          }}
          onBlur={(event) => {
            if (event.relatedTarget) separatorHadFocus.current = false;
            else {
              const element = event.currentTarget;
              queueMicrotask(() => {
                if (element.isConnected && !element.hidden) separatorHadFocus.current = false;
              });
            }
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(event) => {
            if (drag.current?.pointerId === event.pointerId) finish(false, event.currentTarget);
          }}
          onPointerCancel={(event) => {
            if (drag.current?.pointerId === event.pointerId) finish(true, event.currentTarget);
          }}
          onLostPointerCapture={(event) => {
            if (drag.current?.pointerId === event.pointerId) finish(true, event.currentTarget);
          }}
          onKeyDown={onKeyDown}
        >
          <span
            data-slot="split-pane-measure"
            ref={handleMeasure}
            className="mp-split-pane__measure mp:pointer-events-none mp:invisible mp:absolute"
            aria-hidden="true"
          />
          <span
            data-slot="split-pane-line"
            className="mp-split-pane__line mp:h-full mp:w-[2px] mp:bg-[var(--mp-line)]"
            aria-hidden="true"
          />
        </div>
      )}
      {hasSecondary && (
        <div
          data-slot="split-pane-detail"
          className="mp-split-pane__detail mp:min-h-0 mp:min-w-0"
          data-transitioning={transitioning || undefined}
          data-inactive={!interactive || undefined}
        >
          <div
            data-slot="split-pane-secondary"
            {...restSecondary}
            ref={secondaryPane}
            style={detailStyle}
            hidden={settledClosed || current === 100}
            aria-hidden={!interactive || current === 100 ? true : restSecondary['aria-hidden']}
            onFocusCapture={(event) => {
              if (showingSecondary && transitioning) setFocusedWhileOpening(true);
              onSecondaryFocusCapture?.(event);
            }}
            className={cn('mp-split-pane__pane mp:min-h-0 mp:min-w-0', secondaryClassName)}
          >
            <ActivityProvider active={showingSecondary}>{secondary}</ActivityProvider>
          </div>
        </div>
      )}
      {bordered && (
        <MaterialOutline className="mp-frame-outline" radius={frameRadius} exponent={motion.superellipse} />
      )}
    </div>
  );
}
