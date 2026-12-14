'use client';

import * as React from 'react';
import { Slider } from '@base-ui/react/slider';
import { fillet, onFrame } from './core/index.js';
import { useFormReset } from './form-state.js';
import { useMotion, useSpring } from './motion.js';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const cx = (...classes: Array<string | undefined | false>) => classes.filter(Boolean).join(' ');

/** Measures the drawing area so circles remain circular at every container width. */
function useWidth<T extends HTMLElement>(initial = 300, enabled = true): [React.RefObject<T | null>, number] {
  const ref = React.useRef<T>(null);
  const [width, setWidth] = React.useState(initial);
  React.useEffect(() => {
    if (!enabled) return;
    const node = ref.current;
    if (!node) return;
    const measure = () => {
      const next = node.getBoundingClientRect().width;
      if (Number.isFinite(next) && next > 0) setWidth(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);
  return [ref, width];
}

function useStableId(prefix: string) {
  const id = React.useId();
  return `${prefix}-${id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

export interface LiquidSliderProps {
  /** Accessible name for the slider. */
  label: string;
  hideLabel?: boolean;
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  name?: string;
  /** Accessible name for the maximum-value shortcut. */
  maxActionLabel?: string;
  className?: string;
  /** The value is emitted immediately for keyboard, pointer and form input. */
  onValueChange?: (value: number) => void;
  /** Called when a changed value is committed, never for a cancelled drag. */
  onValueCommitted?: (value: number) => void;
  /** The end of the range attracts the thumb within this fraction of the range. */
  snapThreshold?: number;
  showValue?: boolean;
  formatValue?: (value: number) => React.ReactNode;
  /** Accessible value text when the visual formatter returns a non-text node. */
  getAriaValueText?: (value: number) => string;
  startLabel?: React.ReactNode;
  endLabel?: React.ReactNode;
}

/** A single-value slider with a circular-fillet connection at the upper stop. */
export function LiquidSlider({
  label,
  hideLabel = false,
  value,
  defaultValue = 55,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  name,
  maxActionLabel,
  className,
  onValueChange,
  onValueCommitted,
  snapThreshold,
  showValue = true,
  formatValue,
  getAriaValueText,
  startLabel,
  endLabel,
}: LiquidSliderProps) {
  const initialDefault = React.useRef(defaultValue);
  const [internal, setInternal] = React.useState(initialDefault.current);
  const [dragging, setDragging] = React.useState(false);
  const pointerStart = React.useRef<number | null>(null);
  const pointerCancelled = React.useRef(false);
  const currentRef = React.useRef(value ?? internal);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [surfaceRef, width] = useWidth<HTMLDivElement>();
  const { attraction, radius } = useMotion();
  const low = Number.isFinite(min) ? min : 0;
  const high = Number.isFinite(max) && max > low ? max : low + 1;
  const increment = Number.isFinite(step) && step > 0 ? step : 1;
  const current = clamp(Number.isFinite(value ?? internal) ? (value ?? internal) : low, low, high);
  const formattedValue = formatValue ? formatValue(current) : current;
  const valueText =
    getAriaValueText?.(current) ?? (typeof formattedValue === 'string' ? formattedValue : undefined);
  currentRef.current = current;
  const fraction = (current - low) / (high - low);
  const animatedFraction = useSpring(fraction, { immediate: dragging });
  const displayed = clamp(dragging ? fraction : animatedFraction, 0, 1);
  // The actual Base UI control runs from x=23 to x=width-55. The extra space
  // keeps the second disk stationary while the moving disk reaches its stop.
  const left = 23;
  const right = Math.max(left, width - 55);
  const diskX = left + (right - left) * displayed;
  const targetX = Math.max(left, width - 23);
  const bridge = fillet(diskX, 34, 21, targetX, 34, 17, radius * 0.8);
  const gradientId = useStableId('mp-slider-gradient');
  const dots = [0.06, 0.13, 0.21, 0.29, 0.38, 0.48, 0.57, 0.66, 0.76, 0.85];

  const resetValue = () => {
    const requested = value ?? initialDefault.current;
    return clamp(Number.isFinite(requested) ? requested : low, low, high);
  };
  useFormReset(
    rootRef,
    undefined,
    () => {
      const input = rootRef.current?.querySelector<HTMLInputElement>('input[type="range"]');
      if (!input) return;
      // Prepare the native default before reset, so synchronous FormData is correct.
      const previous = input.value;
      input.defaultValue = String(resetValue());
      input.value = previous;
    },
    () => {
      const next = resetValue();
      if (value === undefined) setInternal(next);
      const input = rootRef.current?.querySelector<HTMLInputElement>('input[type="range"]');
      if (input) input.value = String(next);
      currentRef.current = next;
      pointerCancelled.current = true;
      pointerStart.current = null;
      setDragging(false);
    },
  );

  const update = (next: number) => {
    const normalized = clamp(next, low, high);
    currentRef.current = normalized;
    if (value === undefined) setInternal(normalized);
    onValueChange?.(normalized);
  };
  const cancelGesture = () => {
    pointerCancelled.current = true;
    setDragging(false);
    if (pointerStart.current !== null && pointerStart.current !== currentRef.current)
      update(pointerStart.current);
    pointerStart.current = null;
  };

  return (
    <Slider.Root
      ref={rootRef}
      className={cx('mp-liquid-slider', className)}
      value={current}
      min={low}
      max={high}
      step={increment}
      disabled={disabled}
      name={name}
      onValueChange={(next, details) => {
        if (pointerCancelled.current && (details.reason === 'drag' || details.reason === 'track-press')) {
          details.cancel();
          return;
        }
        update(Array.isArray(next) ? next[0] : next);
      }}
      onValueCommitted={(next, details) => {
        setDragging(false);
        if (
          (pointerCancelled.current && details.reason !== 'keyboard') ||
          details.event.type.endsWith('cancel')
        )
          return;
        const raw = Array.isArray(next) ? next[0] : next;
        const threshold = clamp(snapThreshold ?? attraction * 0.15, 0, 1);
        const pointerRelease = details.reason === 'drag' || details.reason === 'track-press';
        const committed = pointerRelease && (raw - low) / (high - low) >= 1 - threshold ? high : raw;
        if (committed !== raw) update(committed);
        onValueCommitted?.(committed);
        pointerStart.current = null;
      }}
      onPointerDownCapture={() => {
        pointerStart.current = current;
        pointerCancelled.current = false;
        setDragging(true);
      }}
      onKeyDownCapture={() => {
        pointerCancelled.current = false;
      }}
      onTouchStartCapture={() => {
        if (pointerStart.current === null) pointerStart.current = current;
        pointerCancelled.current = false;
        setDragging(true);
      }}
      onPointerUpCapture={() => setDragging(false)}
      onPointerCancelCapture={cancelGesture}
      onTouchCancelCapture={cancelGesture}
    >
      <div className="mp-liquid-slider-heading">
        <Slider.Label className={hideLabel ? 'mp-liquid-sr-only' : 'mp-liquid-slider-label'}>
          {label}
        </Slider.Label>
        {showValue && (
          <output className="mp-liquid-slider-value" aria-hidden="true">
            {formattedValue}
          </output>
        )}
      </div>
      <div className="mp-liquid-slider-surface" ref={surfaceRef}>
        <svg
          className="mp-liquid-slider-art"
          viewBox={`0 0 ${width} 68`}
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#3e5deb" />
              <stop offset="0.58" stopColor="#ae86ff" />
              <stop offset="1" stopColor="#8b5cf1" />
            </linearGradient>
          </defs>
          <rect
            x={left}
            y="19"
            width={Math.max(0, targetX - left)}
            height="30"
            rx="15"
            fill={`url(#${gradientId})`}
          />
          {dots.map((p, i) => (
            <circle
              key={p}
              cx={left + (targetX - left) * p}
              cy={i % 2 ? 38 : 30}
              r={i % 3 === 0 ? 1.8 : 1.3}
              fill="white"
              opacity=".54"
            />
          ))}
          <g fill="var(--mp-text)">
            {bridge && <path d={bridge.d} />}
            <circle cx={diskX} cy="34" r="21" />
            <circle cx={targetX} cy="34" r="17" />
          </g>
          <path
            d={`M${targetX} 34c-3.5-5.5-8-5.5-8 0s4.5 5.5 8 0 8-5.5 8 0-4.5 5.5-8 0Z`}
            fill="none"
            stroke="var(--mp-bg)"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
        <button
          type="button"
          className="mp-liquid-slider-stop"
          aria-label={maxActionLabel ?? `Set ${label} to maximum`}
          title={maxActionLabel ?? `Set ${label} to maximum`}
          disabled={disabled}
          onClick={(event) => {
            if ((pointerCancelled.current && event.detail > 0) || current === high) return;
            pointerStart.current = null;
            setDragging(false);
            update(high);
            onValueCommitted?.(high);
          }}
        />
        <Slider.Control className="mp-liquid-slider-control">
          <Slider.Track className="mp-liquid-slider-track">
            <Slider.Thumb className="mp-liquid-slider-thumb" aria-valuetext={valueText} />
          </Slider.Track>
        </Slider.Control>
      </div>
      {(startLabel != null || endLabel != null) && (
        <div className="mp-liquid-slider-ends">
          <span>{startLabel}</span>
          <span>{endLabel}</span>
        </div>
      )}
    </Slider.Root>
  );
}

/** Optional text overrides for localizing the draggable and its instructions. */
export interface GooeyDraggableMessages {
  attach: string;
  detach: string;
  attached: string;
  separate: string;
  releaseToAttach: string;
  moveToward: string;
  instructions: string;
}

export interface GooeyDraggableProps {
  label?: string;
  targetLabel?: string;
  attached?: boolean;
  defaultAttached?: boolean;
  disabled?: boolean;
  className?: string;
  messages?: Partial<GooeyDraggableMessages>;
  onAttachedChange?: (attached: boolean) => void;
}

type DragPoint = { x: number; y: number };

/** Drag or move the object with arrow keys. Enter commits, Escape cancels. */
export function GooeyDraggable({
  label = 'Item',
  targetLabel = 'Group',
  attached,
  defaultAttached = false,
  disabled = false,
  className,
  messages,
  onAttachedChange,
}: GooeyDraggableProps) {
  const [internal, setInternal] = React.useState(defaultAttached);
  const selected = attached ?? internal;
  const [preview, setPreview] = React.useState<DragPoint | null>(null);
  const [areaRef, width] = useWidth<HTMLDivElement>();
  const activePointer = React.useRef<number | null>(null);
  const offset = React.useRef<DragPoint>({ x: 0, y: 0 });
  const pointerOrigin = React.useRef<DragPoint>({ x: 0, y: 0 });
  const moved = React.useRef(false);
  const suppressClick = React.useRef(false);
  const previewRef = React.useRef<DragPoint | null>(null);
  const { attraction, radius } = useMotion();
  const statusId = useStableId('mp-drag-status');
  const travel = Math.max(1, width - 96);
  const targetX = width - 64;
  const restingX = selected ? clamp(1 - 26 / travel, 0, 1) : 0;
  const springX = useSpring(preview?.x ?? restingX, { immediate: preview !== null });
  const springY = useSpring(preview?.y ?? 0, { immediate: preview !== null });
  const x = 32 + (preview?.x ?? springX) * travel;
  const y = 68 + (preview?.y ?? springY);
  const valid = preview !== null && Math.hypot(x - targetX, y - 68) < 49 + attraction * 29;
  const bridge = fillet(x, y, 21, targetX, 68, 28, radius * 0.9);
  const setPosition = (point: DragPoint | null) => {
    previewRef.current = point;
    setPreview(point);
  };
  React.useEffect(() => {
    if (disabled) {
      activePointer.current = null;
      previewRef.current = null;
      setPreview(null);
    }
  }, [disabled]);
  const setAttachment = (next: boolean) => {
    setPosition(null);
    if (next !== selected) {
      if (attached === undefined) setInternal(next);
      onAttachedChange?.(next);
    }
  };
  const commit = (point: DragPoint) => {
    const next = Math.hypot(32 + point.x * travel - targetX, point.y) < 49 + attraction * 29;
    setAttachment(next);
  };
  const pointFromEvent = (event: React.PointerEvent) => {
    const bounds = areaRef.current?.getBoundingClientRect();
    if (!bounds) return { x: 0, y: 0 };
    return {
      x: (event.clientX - bounds.left - 32 - offset.current.x) / travel,
      y: event.clientY - bounds.top - 68 - offset.current.y,
    };
  };
  const text = {
    attach: messages?.attach ?? `Attach ${label} to ${targetLabel}`,
    detach: messages?.detach ?? `Detach ${label} from ${targetLabel}`,
    attached: messages?.attached ?? `${label} is attached to ${targetLabel}`,
    separate: messages?.separate ?? `${label} is separate from ${targetLabel}`,
    releaseToAttach:
      messages?.releaseToAttach ?? `Release or press Enter to attach ${label} to ${targetLabel}`,
    moveToward: messages?.moveToward ?? `Move ${label} toward ${targetLabel}`,
    instructions:
      messages?.instructions ??
      'Click or tap to toggle. Move with arrow keys, Enter commits, Escape cancels.',
  };
  const description = preview
    ? valid
      ? text.releaseToAttach
      : text.moveToward
    : selected
      ? text.attached
      : text.separate;
  return (
    <div className={cx('mp-liquid-drag', className)}>
      <div className="mp-liquid-drag-area" ref={areaRef}>
        <svg viewBox={`0 0 ${width} 136`} className="mp-liquid-drag-art" aria-hidden="true" focusable="false">
          <circle
            cx={targetX}
            cy="68"
            r={49 + attraction * 22}
            fill="var(--mp-soft)"
            stroke="var(--mp-accent)"
            strokeDasharray="3 6"
            opacity={preview ? 0.75 : 0.35}
          />
          <g fill="var(--mp-text)">
            {bridge && <path d={bridge.d} />}
            <circle cx={targetX} cy="68" r="28" />
            <circle cx={x} cy={y} r="21" />
          </g>
          <g stroke="var(--mp-bg)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {selected && !preview ? (
              <path d={`M${targetX - 5} 68l4 4 8-9`} />
            ) : (
              <path d={`M${targetX - 6} 68h12M${targetX} 62v12`} />
            )}
            <g transform={`translate(${x} ${y})`}>
              <path d="M-7 -6h14v12h-14zM-3 -6v-3h6v3" />
            </g>
          </g>
        </svg>
        <button
          type="button"
          className="mp-liquid-drag-hit"
          style={{ left: `${x}px`, top: `${y}px` }}
          aria-label={selected ? text.detach : text.attach}
          title={selected ? text.detach : text.attach}
          aria-describedby={statusId}
          disabled={disabled}
          onPointerDown={(event) => {
            if (disabled || event.button !== 0 || activePointer.current !== null) return;
            const bounds = areaRef.current?.getBoundingClientRect();
            if (!bounds) return;
            event.preventDefault();
            event.currentTarget.focus();
            activePointer.current = event.pointerId;
            pointerOrigin.current = { x: event.clientX, y: event.clientY };
            moved.current = false;
            suppressClick.current = false;
            offset.current = { x: event.clientX - bounds.left - x, y: event.clientY - bounds.top - y };
            setPosition({ x: clamp((x - 32) / travel, 0, 1), y: y - 68 });
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (activePointer.current !== event.pointerId) return;
            if (
              !moved.current &&
              Math.hypot(event.clientX - pointerOrigin.current.x, event.clientY - pointerOrigin.current.y) < 6
            )
              return;
            moved.current = true;
            const next = pointFromEvent(event);
            setPosition({ x: clamp(next.x, 0, 1), y: clamp(next.y, -42, 42) });
          }}
          onPointerUp={(event) => {
            if (activePointer.current !== event.pointerId) return;
            activePointer.current = null;
            const didMove =
              moved.current ||
              Math.hypot(event.clientX - pointerOrigin.current.x, event.clientY - pointerOrigin.current.y) >=
                6;
            if (didMove) {
              suppressClick.current = true;
              const next = pointFromEvent(event);
              commit({ x: clamp(next.x, 0, 1), y: clamp(next.y, -42, 42) });
            } else {
              setPosition(null);
            }
          }}
          onPointerCancel={(event) => {
            if (activePointer.current !== event.pointerId) return;
            activePointer.current = null;
            suppressClick.current = true;
            setPosition(null);
          }}
          onLostPointerCapture={() => {
            if (activePointer.current !== null) {
              activePointer.current = null;
              suppressClick.current = true;
              setPosition(null);
            }
          }}
          onClick={(event) => {
            if (event.detail > 0 && suppressClick.current) {
              suppressClick.current = false;
              return;
            }
            setAttachment(!selected);
          }}
          onKeyDown={(event) => {
            const current = previewRef.current ?? { x: clamp((x - 32) / travel, 0, 1), y: y - 68 };
            const delta = event.shiftKey ? 20 : 8;
            if (event.key === 'Escape') {
              setPosition(null);
              event.preventDefault();
              return;
            }
            if (event.key === 'Enter' || event.key === ' ') {
              if (previewRef.current) commit(current);
              else setAttachment(!selected);
              event.preventDefault();
              return;
            }
            const next = { ...current };
            if (event.key === 'ArrowLeft') next.x = clamp(next.x - delta / travel, 0, 1);
            else if (event.key === 'ArrowRight') next.x = clamp(next.x + delta / travel, 0, 1);
            else if (event.key === 'ArrowUp') next.y = clamp(next.y - delta, -42, 42);
            else if (event.key === 'ArrowDown') next.y = clamp(next.y + delta, -42, 42);
            else return;
            event.preventDefault();
            setPosition(next);
          }}
        />
      </div>
      <div className="mp-liquid-drag-caption">
        <span>{label}</span>
        <span>{targetLabel}</span>
      </div>
      <p id={statusId} className="mp-liquid-drag-status" aria-live="polite">
        {description}. {text.instructions}
      </p>
    </div>
  );
}

export interface LiquidTransitionProps {
  steps: string[];
  /** Index of the step confirmed by the application. */
  active: number;
  label?: string;
  className?: string;
}

/** Displays application-confirmed progress with a spring between steps. */
export function LiquidTransition({ steps, active, label = 'Progress', className }: LiquidTransitionProps) {
  const [ref, width] = useWidth<HTMLDivElement>(300, steps.length > 0);
  const { radius } = useMotion();
  const index = clamp(Number.isFinite(active) ? Math.round(active) : 0, 0, Math.max(0, steps.length - 1));
  const animatedIndex = useSpring(index);
  if (!steps.length) return null;
  const at = (i: number) => (steps.length === 1 ? width / 2 : 18 + ((width - 36) * i) / (steps.length - 1));
  const currentX = at(clamp(animatedIndex, 0, steps.length - 1));
  const targetX = at(index);
  const bridge = fillet(currentX, 24, 15, targetX, 24, 14, radius * 0.7);
  return (
    <div className={cx('mp-liquid-transition', className)} ref={ref}>
      <svg
        viewBox={`0 0 ${width} 48`}
        className="mp-liquid-transition-art"
        aria-hidden="true"
        focusable="false"
      >
        {steps.length > 1 && (
          <line
            x1={at(0)}
            x2={at(steps.length - 1)}
            y1="24"
            y2="24"
            stroke="var(--mp-track)"
            strokeWidth="3"
          />
        )}
        {steps.map((_, i) => (
          <circle
            key={i}
            cx={at(i)}
            cy="24"
            r="14"
            fill={i < index ? 'var(--mp-accent)' : 'var(--mp-track)'}
          />
        ))}
        <g fill="var(--mp-accent)">
          {bridge && <path d={bridge.d} />}
          <circle cx={targetX} cy="24" r="14" />
          <circle cx={currentX} cy="24" r="15" />
        </g>
        {steps.map(
          (_, i) =>
            i < index && (
              <path
                key={i}
                d={`M${at(i) - 5} 24l4 4 6-8`}
                fill="none"
                stroke="var(--mp-accent-ink)"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ),
        )}
      </svg>
      <ol aria-label={label} className="mp-liquid-transition-labels">
        {steps.map((stepName, i) => (
          <li
            key={i}
            aria-current={i === index ? 'step' : undefined}
            className={i === index ? 'mp-liquid-transition-active' : undefined}
          >
            {stepName}
          </li>
        ))}
      </ol>
    </div>
  );
}

export interface MetaballLoaderProps {
  paused?: boolean;
  size?: number;
  label?: string;
  className?: string;
}

/** A bounded SVG-filtered loading indicator. Text stays outside the filter. */
export function MetaballLoader({
  paused = false,
  size = 100,
  label = 'Loading',
  className,
}: MetaballLoaderProps) {
  const { reducedMotion } = useMotion();
  const rootRef = React.useRef<HTMLSpanElement>(null);
  const circles = React.useRef<Array<SVGCircleElement | null>>([]);
  const phase = React.useRef(0);
  const [visible, setVisible] = React.useState(true);
  const [pageVisible, setPageVisible] = React.useState(true);
  const filterId = useStableId('mp-loader-filter');
  const maskId = useStableId('mp-loader-mask');
  const gradientId = useStableId('mp-loader-gradient');
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  React.useEffect(() => {
    const update = () => setPageVisible(document.visibilityState !== 'hidden');
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  React.useEffect(() => {
    if (paused || reducedMotion || !visible || !pageVisible) return;
    return onFrame((dt) => {
      phase.current += dt * 1.2;
      const t = phase.current;
      circles.current.forEach((circle, i) => {
        if (!circle) return;
        if (i === 0) {
          circle.setAttribute('cx', String(60 + Math.cos(t * 0.8) * 4));
          circle.setAttribute('cy', String(60 + Math.sin(t * 1.2) * 4));
          circle.setAttribute('r', String(20 + 3 * Math.sin(t)));
        } else {
          const a = t * (0.6 + i * 0.08) + i * Math.PI * 0.5;
          const distance = 25 + 10 * Math.sin(t * (1 + i * 0.08) + i * 2.4);
          circle.setAttribute('cx', String(60 + Math.cos(a) * distance));
          circle.setAttribute('cy', String(60 + Math.sin(a) * distance * 0.8));
          circle.setAttribute('r', String(11 + 2.5 * Math.sin(t * 1.2 + i)));
        }
      });
    });
  }, [paused, reducedMotion, visible, pageVisible]);
  return (
    <span className={cx('mp-liquid-loader', className)} role="status" aria-label={label} ref={rootRef}>
      <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <defs>
          <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feColorMatrix in="blur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 25 -10" />
          </filter>
          <mask
            id={maskId}
            x="0"
            y="0"
            width="120"
            height="120"
            maskUnits="userSpaceOnUse"
            style={{ maskType: 'alpha' }}
          >
            <g fill="white" filter={`url(#${filterId})`}>
              {[
                { x: 60, y: 60, r: 22 },
                { x: 35, y: 60, r: 13 },
                { x: 85, y: 60, r: 12 },
                { x: 60, y: 35, r: 10 },
                { x: 60, y: 85, r: 9 },
              ].map((circle, i) => (
                <circle
                  key={i}
                  ref={(node) => {
                    circles.current[i] = node;
                  }}
                  cx={circle.x}
                  cy={circle.y}
                  r={circle.r}
                />
              ))}
            </g>
          </mask>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#4566ef" />
            <stop offset=".54" stopColor="#b18aff" />
            <stop offset="1" stopColor="#7446db" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="48" fill="var(--mp-soft)" />
        <rect width="120" height="120" fill={`url(#${gradientId})`} mask={`url(#${maskId})`} />
      </svg>
      <span className="mp-liquid-sr-only">{label}</span>
    </span>
  );
}
