'use client';

import * as React from 'react';
import { FusionPair } from '../../primitives/fusion.js';
import { Icon } from '../../primitives/icon.js';
import { Tooltip } from './tooltip.js';
import { useImpulse } from '../../motion/impulse.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { feedbackKeyboard } from '../../motion/feedback.js';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const transitionStepVariants = cva('mp:flex-[1_1_0] mp:min-w-0 mp:[overflow-wrap:anywhere] mp:text-center', {
  variants: { active: { true: 'mp:text-foreground mp:font-[600]', false: '' } },
});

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

// The former standalone slider is now configured through the shared range control.
export { LiquidSlider, type LiquidSliderProps } from './slider.js';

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
      data-slot="liquid-draggable"
      className={cn(
        'mp-liquid-drag mp:box-border mp:w-full mp:min-w-0 mp:text-foreground mp:font-control',
        className,
      )}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
    >
      <div
        data-slot="liquid-draggable-area"
        className="mp-liquid-drag-area mp:relative mp:w-full mp:h-[136px]"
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
        <svg
          viewBox={`0 0 ${width} 136`}
          data-slot="liquid-draggable-paint"
          className="mp-liquid-drag-art mp:block mp:w-full mp:overflow-visible mp:pointer-events-none mp:relative mp:z-[2] mp:h-[136px]"
          aria-hidden="true"
          focusable="false"
        >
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
          <g color="var(--mp-bg)">
            <Icon
              name={selected && !preview ? 'check' : 'plus'}
              size={20}
              x={targetVisualX - 10}
              y={targetVisualY - 10}
              strokeWidth={2.2}
              opacity={targetIconOpacity}
            />
            <Icon name="file-text" size={18} x={x - 9} y={y - 9} />
          </g>
        </svg>
        <Tooltip content={selected ? text.detach : text.attach}>
          <button
            type="button"
            data-slot="liquid-draggable-handle"
            className="mp-liquid-drag-hit mp:absolute mp:z-[1] mp:box-border mp:w-[46px] mp:h-[46px] mp:p-0"
            style={{ left: `${x}px`, top: `${y}px` }}
            aria-label={selected ? text.detach : text.attach}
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
                Math.hypot(event.clientX - pointerOrigin.current.x, event.clientY - pointerOrigin.current.y) <
                  6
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
                Math.hypot(
                  event.clientX - pointerOrigin.current.x,
                  event.clientY - pointerOrigin.current.y,
                ) >= 6;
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
        </Tooltip>
      </div>
      <div
        data-slot="liquid-draggable-caption"
        className="mp-liquid-drag-caption mp:flex mp:justify-between mp:gap-[16px] mp:text-muted-foreground mp:text-[0.75rem] mp:leading-[1.4]"
      >
        <span>{label}</span>
        <span>{targetLabel}</span>
      </div>
      <p
        id={statusId}
        data-slot="liquid-draggable-status"
        className="mp-liquid-drag-status mp:mt-[8px] mp:mx-0 mp:mb-0 mp:text-muted-foreground mp:text-[0.75rem] mp:leading-[1.5]"
        aria-live="polite"
      >
        {description}. {text.instructions}
      </p>
    </div>
  );
}

export interface LiquidTransitionProps {
  steps: readonly string[];
  /** Index of the step confirmed by the application. */
  active: number;
  label?: string;
  className?: string;
  /** Completed indices. When omitted, earlier steps keep the original sequential behavior. */
  completed?: readonly number[];
  /** Localized description announced with each completed step. */
  completedLabel?: string;
  /** Allow users to request a step. The host must update active after accepting it. */
  onStepSelect?: (index: number, event: React.MouseEvent<HTMLButtonElement>) => void;
  disabledSteps?: readonly number[];
}

/** Displays application-confirmed progress with a spring between steps. */
export function LiquidTransition({
  steps,
  active,
  label = 'Progress',
  className,
  completed,
  completedLabel = 'Completed',
  onStepSelect,
  disabledSteps = [],
}: LiquidTransitionProps) {
  const [ref, width] = useWidth<HTMLDivElement>(300, steps.length > 0);
  const { radius } = useMotion();
  const index = clamp(Number.isFinite(active) ? Math.round(active) : 0, 0, Math.max(0, steps.length - 1));
  const animatedIndex = useSpring(index);
  if (!steps.length) return null;
  const at = (i: number) => (steps.length === 1 ? width / 2 : 18 + ((width - 36) * i) / (steps.length - 1));
  const currentX = at(clamp(animatedIndex, 0, steps.length - 1));
  const targetX = at(index);
  const isComplete = (i: number) => (completed ? completed.includes(i) : i < index);
  return (
    <div
      data-slot="liquid-transition"
      className={cn(
        'mp-liquid-transition mp:box-border mp:w-full mp:min-w-0 mp:text-foreground mp:font-control',
        className,
      )}
      ref={ref}
    >
      <svg
        viewBox={`0 0 ${width} 48`}
        data-slot="liquid-transition-paint"
        className="mp-liquid-transition-art mp:block mp:w-full mp:overflow-visible mp:pointer-events-none mp:h-[48px]"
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
            fill={isComplete(i) ? 'var(--mp-accent)' : 'var(--mp-track)'}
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
            isComplete(i) && (
              <Icon
                key={i}
                name="check"
                size={16}
                x={at(i) - 8}
                y={16}
                color="var(--mp-accent-ink)"
                strokeWidth={2.5}
              />
            ),
        )}
      </svg>
      <ol
        data-slot="liquid-transition-steps"
        aria-label={label}
        className="mp-liquid-transition-labels mp:flex mp:justify-between mp:gap-[4px] mp:pt-[4px] mp:px-0 mp:pb-0 mp:m-0 mp:list-none mp:text-muted-foreground mp:text-[0.75rem] mp:leading-[1.35]"
      >
        {steps.map((stepName, i) => (
          <li
            key={i}
            aria-current={!onStepSelect && i === index ? 'step' : undefined}
            data-slot="liquid-transition-step"
            className={cn(
              transitionStepVariants({ active: i === index }),
              i === index && 'mp-liquid-transition-active',
            )}
          >
            {onStepSelect ? (
              <button
                type="button"
                data-slot="liquid-transition-trigger"
                className="mp-liquid-transition-step mp:relative mp:box-border mp:w-full mp:max-w-full mp:min-h-[32px] mp:p-[4px] mp:cursor-pointer"
                disabled={disabledSteps.includes(i)}
                aria-current={i === index ? 'step' : undefined}
                onClick={(event) => onStepSelect(i, event)}
              >
                {stepName}
                {isComplete(i) && <span className="mp-liquid-sr-only"> {completedLabel}</span>}
              </button>
            ) : (
              stepName
            )}
            {!onStepSelect && isComplete(i) && <span className="mp-liquid-sr-only"> {completedLabel}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
