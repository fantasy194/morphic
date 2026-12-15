'use client';

import * as React from 'react';
import { Slider } from '@base-ui/react/slider';
import { materialDefaults, onFrame } from './core/index.js';
import { useFormReset } from './form-state.js';
import { FusionPair } from './fusion.js';
import { useImpulse } from './impulse.js';
import { useMotion, useSpring } from './motion.js';
import { feedbackKeyboard } from './feedback.js';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const ease = (start: number, end: number, value: number) => {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
};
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

/** At the accepted maximum the thumb and stop coalesce into one compact disk. */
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
  const draggingFromStop = React.useRef(false);
  const currentRef = React.useRef(value ?? internal);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [surfaceRef, width] = useWidth<HTMLDivElement>();
  const { attraction, radius, stiffness, damping, reducedMotion } = useMotion();
  const low = Number.isFinite(min) ? min : 0;
  const high = Number.isFinite(max) && max > low ? max : low + 1;
  const increment = Number.isFinite(step) && step > 0 ? step : 1;
  const current = clamp(Number.isFinite(value ?? internal) ? (value ?? internal) : low, low, high);
  const formattedValue = formatValue ? formatValue(current) : current;
  const valueText =
    getAriaValueText?.(current) ?? (typeof formattedValue === 'string' ? formattedValue : undefined);
  currentRef.current = current;
  const fraction = (current - low) / (high - low);
  const animatedFraction = useSpring(fraction, {
    immediate: dragging,
    damping: current === high ? Math.max(0.76, damping) : damping,
  });
  const displayed = clamp(dragging ? fraction : animatedFraction, 0, 1);
  // The actual Base UI control runs from x=23 to x=width-55. The extra space
  // keeps the second disk stationary while the moving disk reaches its stop.
  const left = 23;
  const right = Math.max(left, width - 55);
  const diskX = left + (right - left) * displayed;
  const targetX = Math.max(left, width - 23);
  // The end stop responds only to the approaching thumb. Its hit area stays put.
  const sliderActive = dragging || Math.abs(fraction - animatedFraction) > 0.002;
  const sliderAffinity =
    !disabled && sliderActive ? clamp((100 - Math.abs(targetX - diskX)) / 65, 0, 1) * attraction : 0;
  const sliderSurface = clamp(useSpring(sliderAffinity), 0, 1);
  // A near miss only previews the join. The accepted value brings the two
  // centers together before the shared disk settles back to its resting size.
  const atStop = current === high && (!dragging || pointerStart.current === high);
  const arrival = useSpring(atStop ? 1 : 0, {
    from: 0,
    stiffness: stiffness * (atStop ? 0.42 : 1.4),
    // A lively material may overshoot the stop, but cannot detach it again.
    damping: Math.max(0.64, damping),
  });
  // Keep subpixel rebound of the incoming spring inside the merged disk.
  const near = 1 - ease(0.002, 0.002 + 32 / Math.max(1, right - left), 1 - displayed);
  const meet = near * ease(0.15, 0.72, arrival);
  // The scale response starts only once there is a single silhouette.
  const settle = useSpring(meet === 1 ? 1 : 0, {
    stiffness: stiffness * 1.8,
    damping: Math.max(0.7, damping),
  });
  const visualTargetX = targetX - 5 * sliderSurface * (1 - meet);
  const visualThumbX = diskX + (visualTargetX - diskX) * meet;
  const sharedRadius = 22 - 5 * settle;
  const thumbRadius = (21 - 1.2 * sliderSurface) * (1 - meet) + sharedRadius * meet;
  const stopRadius = (17 + 1.2 * sliderSurface) * (1 - meet) + sharedRadius * meet;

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
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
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
      onPointerDownCapture={(event) => {
        if (disabled || event.button !== 0 || !surfaceRef.current?.contains(event.target as Node)) return;
        pointerStart.current = current;
        pointerCancelled.current = false;
        setDragging(true);
      }}
      onKeyDownCapture={(event) => {
        feedbackKeyboard.onKeyDownCapture(event);
        pointerCancelled.current = false;
      }}
      onTouchStartCapture={(event) => {
        if (disabled || !surfaceRef.current?.contains(event.target as Node)) return;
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
      <div
        className="mp-liquid-slider-surface"
        ref={surfaceRef}
        style={
          {
            '--mp-grab-x': visualThumbX + 'px',
            '--mp-grab-size': 2 * thumbRadius + 'px',
            '--mp-stop-x': visualTargetX + 'px',
            '--mp-stop-size': 2 * stopRadius + 'px',
          } as React.CSSProperties
        }
      >
        <svg
          className="mp-liquid-slider-art"
          data-merged={meet === 1 ? '' : undefined}
          viewBox={`0 0 ${width} 68`}
          aria-hidden="true"
          focusable="false"
        >
          <rect
            x={left}
            y="19"
            width={Math.max(0, targetX - left)}
            height="30"
            rx="15"
            fill="var(--mp-accent)"
          />
          <FusionPair
            x1={visualThumbX}
            y1={34}
            r1={thumbRadius}
            x2={visualTargetX}
            y2={34}
            r2={stopRadius}
            radius={radius * 0.8}
            fill="var(--mp-text)"
          />
          <path
            d={`M${visualTargetX} 34c-3.5-5.5-8-5.5-8 0s4.5 5.5 8 0 8-5.5 8 0-4.5 5.5-8 0Z`}
            fill="none"
            stroke="var(--mp-bg)"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
        <Slider.Control className="mp-liquid-slider-control">
          <Slider.Track className="mp-liquid-slider-track">
            <Slider.Thumb className="mp-liquid-slider-thumb" aria-valuetext={valueText}>
              {/* Keep the shortcut at the physical stop. Once joined, let the
                  thumb measure the grab offset so the whole disk can drag. */}
              <button
                type="button"
                className="mp-liquid-slider-stop"
                style={{ left: targetX - (left + (right - left) * fraction) }}
                aria-label={maxActionLabel ?? `Set ${label} to maximum`}
                title={maxActionLabel ?? `Set ${label} to maximum`}
                disabled={disabled}
                onPointerDown={(event) => {
                  draggingFromStop.current = current === high;
                  if (!draggingFromStop.current) event.stopPropagation();
                }}
                onTouchStart={(event) => {
                  if (current !== high) event.stopPropagation();
                }}
                onClick={(event) => {
                  if (
                    current === high ||
                    (event.detail > 0 && (pointerCancelled.current || draggingFromStop.current))
                  )
                    return;
                  pointerStart.current = null;
                  setDragging(false);
                  update(high);
                  onValueCommitted?.(high);
                }}
              />
            </Slider.Thumb>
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
  // Only a confirmed attachment sends a pulse through the receiving surface.
  const landing = useImpulse(selected);
  const [preview, setPreview] = React.useState<DragPoint | null>(null);
  const [areaRef, width] = useWidth<HTMLDivElement>();
  const activePointer = React.useRef<number | null>(null);
  const offset = React.useRef<DragPoint>({ x: 0, y: 0 });
  const pointerOrigin = React.useRef<DragPoint>({ x: 0, y: 0 });
  const moved = React.useRef(false);
  const suppressClick = React.useRef(false);
  const previewRef = React.useRef<DragPoint | null>(null);
  const { attraction, radius, reducedMotion } = useMotion();
  const statusId = useStableId('mp-drag-status');
  const travel = Math.max(1, width - 96);
  const targetX = width - 64;
  const restingX = selected ? clamp(1 - 26 / travel, 0, 1) : 0;
  const springX = useSpring(preview?.x ?? restingX, { immediate: preview !== null });
  const springY = useSpring(preview?.y ?? 0, { immediate: preview !== null });
  const x = 32 + (preview?.x ?? springX) * travel;
  const y = 68 + (preview?.y ?? springY);
  const distance = Math.hypot(x - targetX, y - 68);
  const valid = preview !== null && distance < 49 + attraction * 29;
  // Deform the two surfaces as a reversible preview. Attachment is committed separately.
  const approach = preview ? clamp((145 - distance) / 105, 0, 1) * attraction : 0;
  const surface = clamp(useSpring(approach), 0, 1);
  const targetVisualX = targetX + clamp((x - targetX) * 0.12, -8, 8) * surface;
  const targetVisualY = 68 + clamp((y - 68) * 0.12, -5, 5) * surface;
  const objectRadius = 21 - 1.2 * surface;
  const receiving = selected && !preview && landing.active;
  const targetRadius = 28 + 1.8 * surface + (receiving ? 2.6 * landing.sample(80) : 0);
  const haloRadius = Math.min(65, 49 + attraction * 22) - (receiving ? 3.2 * landing.sample(110) : 0);
  // Keep the foreground legible if the dragged object crosses the target icon.
  const targetIconOpacity = preview ? clamp((distance - 14) / 14, 0, 1) : 1;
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
    <div
      className={cx('mp-liquid-drag', className)}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
    >
      <div
        className="mp-liquid-drag-area"
        style={
          {
            '--mp-grab-x': x + 'px',
            '--mp-grab-y': y + 'px',
            '--mp-grab-size': 2 * objectRadius + 'px',
          } as React.CSSProperties
        }
        ref={areaRef}
        data-mp-overlap={preview && distance < 28 ? '' : undefined}
      >
        <svg viewBox={`0 0 ${width} 136`} className="mp-liquid-drag-art" aria-hidden="true" focusable="false">
          <circle
            cx={targetX}
            cy="68"
            r={haloRadius}
            fill="var(--mp-soft)"
            stroke="var(--mp-accent)"
            strokeDasharray="3 6"
            opacity={preview ? 0.75 : 0.35}
          />
          <FusionPair
            x1={x}
            y1={y}
            r1={objectRadius}
            x2={targetVisualX}
            y2={targetVisualY}
            r2={targetRadius}
            radius={radius * 0.9}
            fill="var(--mp-text)"
          />
          <g stroke="var(--mp-bg)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
            {selected && !preview ? (
              <path opacity={targetIconOpacity} d={`M${targetVisualX - 5} ${targetVisualY}l4 4 8-9`} />
            ) : (
              <path
                opacity={targetIconOpacity}
                d={`M${targetVisualX - 6} ${targetVisualY}h12M${targetVisualX} ${targetVisualY - 6}v12`}
              />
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
        <FusionPair
          x1={currentX}
          y1={24}
          r1={15}
          x2={targetX}
          y2={24}
          r2={14}
          radius={radius * 0.7}
          fill="var(--mp-accent)"
        />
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

const initialPhase = 0.95;
const wave = (angle: number) => 0.5 - 0.5 * Math.cos(angle);

// Four phase-shifted drops leave a common center. The radius of the core
// falls while they separate, so a split does not look like new work arriving.
function loaderPoint(index: number, phase: number) {
  if (index === 0)
    return {
      x: 60 + 1.5 * Math.sin(phase * 2),
      y: 60 - 1.5 * Math.sin(phase),
      r: 20.5 - 6.5 * wave(phase),
    };
  const u = wave(phase - (index - 2.5) * 0.72);
  const travel = u * u * (3 - 2 * u);
  const distance = 11 + 28 * travel;
  const angle = phase * 0.25 + ((index - 1) * Math.PI) / 2 + Math.PI / 4 + 0.18 * travel;
  return {
    x: 60 + Math.cos(angle) * distance,
    y: 60 + Math.sin(angle) * distance,
    r: 10 - 1.9 * travel,
  };
}

/** A bounded SVG-filtered loading indicator. Text stays outside the filter. */
export function MetaballLoader({
  paused = false,
  size = 100,
  label = 'Loading',
  className,
}: MetaballLoaderProps) {
  const { reducedMotion, fusionBlur, stiffness } = useMotion();
  const rootRef = React.useRef<HTMLSpanElement>(null);
  const circles = React.useRef<Array<SVGCircleElement | null>>([]);
  const phase = React.useRef(initialPhase);
  const [visible, setVisible] = React.useState(true);
  const [pageVisible, setPageVisible] = React.useState(true);
  const filterId = useStableId('mp-loader-filter');
  const maskId = useStableId('mp-loader-mask');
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
    const rate = clamp(Math.sqrt(stiffness / materialDefaults.stiffness), 0.25, 2);
    return onFrame((dt) => {
      phase.current = (phase.current + dt * ((2 * Math.PI) / 3.4) * rate) % (Math.PI * 8);
      circles.current.forEach((circle, i) => {
        if (!circle) return;
        const point = loaderPoint(i, phase.current);
        circle.setAttribute('cx', String(point.x));
        circle.setAttribute('cy', String(point.y));
        circle.setAttribute('r', String(point.r));
      });
    });
  }, [paused, reducedMotion, visible, pageVisible, stiffness]);
  return (
    <span className={cx('mp-liquid-loader', className)} role="status" aria-label={label} ref={rootRef}>
      <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        <defs>
          <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 25 -10"
              result="shape"
            />
            <feGaussianBlur in="shape" stdDeviation={fusionBlur * 0.12} />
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
              {Array.from({ length: 5 }, (_, i) => loaderPoint(i, initialPhase)).map((circle, i) => (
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
        </defs>
        <circle cx="60" cy="60" r="48" fill="var(--mp-soft)" />
        <rect width="120" height="120" fill="var(--mp-accent)" mask={`url(#${maskId})`} />
      </svg>
      <span className="mp-liquid-sr-only">{label}</span>
    </span>
  );
}
