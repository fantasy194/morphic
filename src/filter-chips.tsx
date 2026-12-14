'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { fillet } from './core/index.js';
import { SeamBlur } from './joint-paint.js';
import { useMotion, useSpring } from './motion.js';

export interface FilterChipItem {
  /** Unique within this group. */
  value: string;
  label: ReactNode;
  /** Provide a name when the visual label does not contain readable text. */
  ariaLabel?: string;
  disabled?: boolean;
}

export interface FilterChipsProps {
  /** Accessible name for the set of filters. */
  label: string;
  items: readonly FilterChipItem[];
  /** Selected values. When supplied, the group is controlled by its parent. */
  value?: readonly string[];
  /** Initial selected values for an uncontrolled group. */
  defaultValue?: readonly string[];
  onValueChange?: (value: string[]) => void;
  disabled?: boolean;
  className?: string;
}

type ChipRect = { x: number; y: number; width: number; height: number };
type ChipLayout = { width: number; height: number; rects: ChipRect[] };
const initialLayout: ChipLayout = { width: 0, height: 0, rects: [] };
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

function sameLayout(a: ChipLayout, b: ChipLayout): boolean {
  if (a.width !== b.width || a.height !== b.height || a.rects.length !== b.rects.length) return false;
  return a.rects.every((rect, index) => {
    const next = b.rects[index];
    return rect.x === next.x && rect.y === next.y && rect.width === next.width && rect.height === next.height;
  });
}

/** Keep SVG coordinates in the same space as the measured, wrapped controls. */
function useChipLayout(ref: RefObject<HTMLDivElement | null>, items: readonly FilterChipItem[], gap: number) {
  const [layout, setLayout] = useState(initialLayout);

  useClientLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    const view = group.ownerDocument.defaultView;
    let frame = 0;
    let disposed = false;
    const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>(':scope > .mp-filter-chip'));
    const measure = () => {
      frame = 0;
      if (disposed) return;
      const bounds = group.getBoundingClientRect();
      const rects = buttons.map((button) => {
        const rect = button.getBoundingClientRect();
        return {
          x: rect.left - bounds.left,
          y: rect.top - bounds.top,
          width: rect.width,
          height: rect.height,
        };
      });
      const next = { width: bounds.width, height: bounds.height, rects };
      setLayout((current) => (sameLayout(current, next) ? current : next));
    };
    const schedule = () => {
      if (!disposed && !frame && view) frame = view.requestAnimationFrame(measure);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(group);
    buttons.forEach((button) => observer?.observe(button));
    // Direction and layout classes can move controls without resizing them.
    const mutationObserver = typeof MutationObserver === 'undefined' ? null : new MutationObserver(schedule);
    for (let ancestor: Element | null = group; ancestor; ancestor = ancestor.parentElement) {
      mutationObserver?.observe(ancestor, { attributes: true, attributeFilter: ['dir', 'class', 'style'] });
    }
    view?.addEventListener('resize', schedule);
    // Font loads can change a label's width even when the outer group is fixed.
    group.ownerDocument.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      disposed = true;
      observer?.disconnect();
      mutationObserver?.disconnect();
      view?.removeEventListener('resize', schedule);
      if (frame && view) view.cancelAnimationFrame(frame);
    };
  }, [ref, items, gap]);

  return layout;
}

function ChipButton({
  item,
  selected,
  disabled,
  onToggle,
}: {
  item: FilterChipItem;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const progress = clamp01(useSpring(selected ? 1 : 0));
  return (
    <button
      type="button"
      className="mp-filter-chip"
      disabled={disabled}
      aria-pressed={selected}
      aria-label={item.ariaLabel}
      onClick={onToggle}
    >
      <span className="mp-filter-chip-mark" aria-hidden="true">
        {selected && (
          <svg
            viewBox="0 0 16 16"
            focusable="false"
            style={{ transform: `scale(${0.75 + progress * 0.25})`, opacity: 0.75 + progress * 0.25 }}
          >
            <path d="M3.2 8.3 6.5 11.4 12.8 4.6" />
          </svg>
        )}
      </span>
      <span className="mp-filter-chip-label">{item.label}</span>
    </button>
  );
}

function ChipBridge({
  a,
  b,
  connected,
  from,
  to,
}: {
  a: ChipRect;
  b: ChipRect;
  connected: boolean;
  from: string;
  to: string;
}) {
  const motion = useMotion();
  const progress = clamp01(useSpring(connected ? 1 : 0));
  const filterId = `mp-chip-blur-${useId().replace(/[^\w-]/g, '')}`;
  const left = a.x <= b.x ? a : b;
  const right = a.x <= b.x ? b : a;
  const leftRadius = left.height / 2;
  const rightRadius = right.height / 2;
  const x1 = left.x + left.width - leftRadius;
  const x2 = right.x + rightRadius;
  const y1 = left.y + leftRadius;
  const y2 = right.y + rightRadius;
  // Keeping the disk centers fixed preserves exact circle-to-circle tangency.
  // As the spring retracts the radius, the neck narrows until it separates.
  const bridge = fillet(x1, y1, leftRadius, x2, y2, rightRadius, motion.radius * progress);
  if (!bridge) return null;
  const blur = motion.fusionBlur * (0.16 + (1 - progress) * 0.3);
  const pad = Math.ceil(blur * 4 + 2);
  return (
    <g>
      {blur > 0 && (
        <defs>
          <filter
            id={filterId}
            x={x1 - leftRadius - pad}
            y={Math.min(y1 - leftRadius, y2 - rightRadius) - pad}
            width={x2 - x1 + leftRadius + rightRadius + pad * 2}
            height={Math.max(left.height, right.height) + pad * 2}
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <SeamBlur sigma={blur} />
          </filter>
        </defs>
      )}
      <path
        data-mp-chip-bridge=""
        data-from={from}
        data-to={to}
        d={bridge.d}
        fill="var(--mp-accent)"
        filter={blur > 0 ? `url(#${filterId})` : undefined}
      />
    </g>
  );
}

/** Multiple independent filters that connect only when neighboring choices are selected. */
export function FilterChips({
  label,
  items,
  value,
  defaultValue = [],
  onValueChange,
  disabled = false,
  className,
}: FilterChipsProps) {
  const [uncontrolled, setUncontrolled] = useState<string[]>(() => [...defaultValue]);
  const selected = value ?? uncontrolled;
  const { radius } = useMotion();
  // A fillet needs a smaller gap than its radius. Keep this relationship at
  // low material-radius settings so selected neighbors can still connect.
  const gap = Math.min(8, Math.max(0, radius * 0.65));
  const groupRef = useRef<HTMLDivElement>(null);
  const layout = useChipLayout(groupRef, items, gap);
  const ready =
    layout.width > 0 &&
    layout.height > 0 &&
    layout.rects.length === items.length &&
    layout.rects.every((rect) => rect.width > 0 && rect.height > 0);

  function toggle(item: FilterChipItem) {
    if (disabled || item.disabled) return;
    const next = selected.includes(item.value)
      ? selected.filter((entry) => entry !== item.value)
      : [...selected, item.value];
    if (value === undefined) setUncontrolled(next);
    onValueChange?.(next);
  }

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label={label}
      className={['mp-filter-chips', className].filter(Boolean).join(' ')}
      style={{ columnGap: `${gap}px` }}
      data-geometry={ready ? 'true' : undefined}
    >
      {ready && (
        <svg
          className="mp-filter-chip-paint"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          {items.slice(0, -1).map((item, index) => {
            const next = items[index + 1];
            const first = layout.rects[index];
            const second = layout.rects[index + 1];
            // Neighboring DOM items that wrap onto different rows must never merge.
            const sameRow = Math.abs(first.y + first.height / 2 - second.y - second.height / 2) < 1;
            return sameRow ? (
              <ChipBridge
                key={JSON.stringify([item.value, next.value])}
                a={first}
                b={second}
                from={item.value}
                to={next.value}
                connected={selected.includes(item.value) && selected.includes(next.value)}
              />
            ) : null;
          })}
        </svg>
      )}
      {items.map((item) => (
        <ChipButton
          key={item.value}
          item={item}
          disabled={disabled || Boolean(item.disabled)}
          selected={selected.includes(item.value)}
          onToggle={() => toggle(item)}
        />
      ))}
    </div>
  );
}
