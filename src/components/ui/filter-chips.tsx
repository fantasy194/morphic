'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { AdjacentBridge, shareRow, useAdjacentLayout } from '../../primitives/adjacent-material.js';
import { Icon } from '../../primitives/icon.js';
import { RoundOutline } from '../../primitives/material-outline.js';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { feedbackKeyboard } from '../../motion/feedback.js';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';

const filterChipsVariants = cva('mp:flex mp:flex-wrap mp:min-w-0 mp:font-control', {
  variants: {
    variant: {
      toggle: 'mp:relative mp:isolate mp:items-center mp:gap-x-2 mp:gap-y-2.5 mp:w-full',
      applied: 'mp:gap-1.5 mp:max-w-full mp:text-foreground mp:text-copy mp:leading-[1.45] mp:text-start',
    },
  },
});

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
  /** Applied conditions show selected values as remove actions. */
  variant?: 'toggle' | 'applied';
  /** Accessible name for a remove action in the applied variant. */
  removeLabel?: (item: FilterChipItem) => string;
  /** Focus destination after the accepted removal of the last condition. */
  emptyFocusRef?: RefObject<HTMLElement | null>;
  disabled?: boolean;
  className?: string;
}

function AppliedChip({
  item,
  present,
  disabled,
  onRemove,
  onRest,
  removeLabel,
}: {
  item: FilterChipItem;
  present: boolean;
  disabled: boolean;
  onRemove: (item: FilterChipItem, button: HTMLButtonElement) => void;
  onRest: (value: string) => void;
  removeLabel: string;
}) {
  const progress = useSpring(present ? 1 : 0, { from: 0 });
  const amount = clamp01(progress);
  useEffect(() => {
    if (!present && progress === 0) onRest(item.value);
  }, [item.value, present, progress, onRest]);

  return (
    <div
      data-slot="filter-chip-applied"
      className="mp-condition mp:grid mp:isolate mp:max-w-full mp:min-w-0"
      data-removing={present ? undefined : ''}
      aria-hidden={present ? undefined : true}
      style={{ '--mp-condition-p': amount } as CSSProperties}
    >
      <button
        {...feedbackKeyboard}
        data-slot="filter-chip-remove"
        className="mp:relative mp:isolate mp:inline-flex mp:items-center mp:justify-center mp:gap-1.5 mp:min-w-0 mp:min-h-[30px] mp:px-2.5 mp:pl-[13px] mp:py-[5px] mp:cursor-pointer"
        type="button"
        aria-label={removeLabel}
        disabled={disabled || !present}
        onClick={(event) => onRemove(item, event.currentTarget)}
      >
        <span className="mp:min-w-0 mp:wrap-anywhere mp:text-start">{item.label}</span>
        <Icon name="x" size={14} strokeWidth={2.5} />
      </button>
    </div>
  );
}

function AppliedFilters({
  label,
  items,
  selected,
  onRemove,
  removeLabel,
  emptyFocusRef,
  disabled,
  className,
}: {
  label: string;
  items: readonly FilterChipItem[];
  selected: readonly string[];
  onRemove: (item: FilterChipItem) => void;
  removeLabel?: (item: FilterChipItem) => string;
  emptyFocusRef?: RefObject<HTMLElement | null>;
  disabled: boolean;
  className?: string;
}) {
  const { superellipse, reducedMotion } = useMotion();
  const container = useRef<HTMLDivElement>(null);
  const applied = useMemo(() => items.filter((item) => selected.includes(item.value)), [items, selected]);
  const [previous, setPrevious] = useState(applied);
  const [paint, setPaint] = useState([...applied]);
  if (previous !== applied) {
    const values = new Set(applied.map((item) => item.value));
    const next = [...applied];
    paint.forEach((item, index) => {
      if (!reducedMotion && !values.has(item.value)) next.splice(index, 0, item);
    });
    setPrevious(applied);
    setPaint(next);
  }

  const pending = useRef<{ value: string; index: number; button: HTMLButtonElement } | null>(null);
  useEffect(() => {
    const request = pending.current;
    if (!request || applied.some((item) => item.value === request.value)) return;
    pending.current = null;
    const doc = request.button.ownerDocument;
    // A delayed decision must never steal focus from another control.
    if (doc.activeElement !== request.button && doc.activeElement !== doc.body) return;
    const buttons = container.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)');
    const target = buttons?.[Math.min(request.index, buttons.length - 1)] ?? emptyFocusRef?.current;
    target?.focus({ preventScroll: true });
  }, [applied, emptyFocusRef]);
  const active = new Set(applied.map((item) => item.value));
  const activeRef = useRef(active);
  activeRef.current = active;
  if (!paint.length) return null;

  function remove(item: FilterChipItem, button: HTMLButtonElement) {
    if (disabled || item.disabled) return;
    pending.current = {
      value: item.value,
      button,
      index: applied.findIndex((entry) => entry.value === item.value),
    };
    onRemove(item);
  }
  function defaultRemoveLabel(item: FilterChipItem) {
    const name =
      item.ariaLabel ??
      (typeof item.label === 'string' || typeof item.label === 'number' ? item.label : item.value);
    return 'Remove ' + name;
  }

  return (
    <div
      ref={container}
      data-slot="filter-chips"
      className={cn('mp-conditions', filterChipsVariants({ variant: 'applied' }), className)}
      role="group"
      tabIndex={-1}
      aria-label={label}
      style={cornerStyle(superellipse)}
      data-mp-reduced={reducedMotion || undefined}
    >
      {paint.map((item) => (
        <AppliedChip
          key={item.value}
          item={item}
          present={active.has(item.value)}
          disabled={disabled || Boolean(item.disabled)}
          onRemove={remove}
          onRest={(value) =>
            setPaint((current) =>
              activeRef.current.has(value) ? current : current.filter((entry) => entry.value !== value),
            )
          }
          removeLabel={removeLabel?.(item) ?? defaultRemoveLabel(item)}
        />
      ))}
    </div>
  );
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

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
      data-slot="filter-chip"
      className="mp-filter-chip mp:relative mp:z-1 mp:box-border mp:inline-flex mp:items-center mp:justify-center mp:gap-[5px] mp:min-w-control mp:max-w-full mp:min-h-[42px] mp:pr-3.5 mp:pl-3 mp:py-0 mp:text-foreground mp:bg-card mp:text-center mp:whitespace-nowrap mp:cursor-pointer"
      disabled={disabled}
      aria-pressed={selected}
      aria-label={item.ariaLabel}
      onClick={onToggle}
    >
      {!selected && <RoundOutline />}
      <span
        data-slot="filter-chip-mark"
        className="mp-filter-chip-mark mp:inline-flex mp:flex-[0_0_13px] mp:w-[13px] mp:h-[13px]"
        aria-hidden="true"
      >
        {selected && (
          <Icon
            name="check"
            size={13}
            style={{ transform: `scale(${0.75 + progress * 0.25})`, opacity: 0.75 + progress * 0.25 }}
          />
        )}
      </span>
      <span
        data-slot="filter-chip-label"
        className="mp-filter-chip-label mp:overflow-hidden mp:text-ellipsis"
      >
        {item.label}
      </span>
    </button>
  );
}

function ToggleFilters({
  label,
  items,
  selected,
  onToggle,
  disabled,
  className,
}: {
  label: string;
  items: readonly FilterChipItem[];
  selected: readonly string[];
  onToggle: (item: FilterChipItem) => void;
  disabled: boolean;
  className?: string;
}) {
  const { radius, reducedMotion } = useMotion();
  // A fillet needs a smaller gap than its radius. Keep this relationship at
  // low material-radius settings so selected neighbors can still connect.
  const gap = Math.min(8, Math.max(0, radius * 0.65));
  const groupRef = useRef<HTMLDivElement>(null);
  const layout = useAdjacentLayout(groupRef, {
    selector: ':scope > .mp-filter-chip',
    revision: items,
    spacing: gap,
  });
  const ready =
    layout.width > 0 &&
    layout.height > 0 &&
    layout.rects.length === items.length &&
    layout.rects.every((rect) => rect.width > 0 && rect.height > 0);

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label={label}
      data-slot="filter-chips"
      className={cn('mp-filter-chips', filterChipsVariants({ variant: 'toggle' }), className)}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
      style={{ columnGap: `${gap}px` }}
      data-geometry={ready ? 'true' : undefined}
    >
      {ready && (
        <svg
          data-slot="filter-chips-paint"
          className="mp-filter-chip-paint mp:absolute mp:inset-0 mp:z-0 mp:w-full mp:h-full mp:overflow-visible mp:pointer-events-none"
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
            return shareRow(first, second) ? (
              <AdjacentBridge
                key={JSON.stringify([item.value, next.value])}
                a={first}
                b={second}
                attributes={{ 'data-mp-chip-bridge': '', 'data-from': item.value, 'data-to': next.value }}
                fill="var(--mp-accent)"
                active={selected.includes(item.value) && selected.includes(next.value)}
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
          onToggle={() => onToggle(item)}
        />
      ))}
    </div>
  );
}

/** Choose independent filters, or remove the filters already applied. */
export function FilterChips({
  label,
  items,
  value,
  defaultValue = [],
  onValueChange,
  variant = 'toggle',
  removeLabel,
  emptyFocusRef,
  disabled = false,
  className,
}: FilterChipsProps) {
  const [uncontrolled, setUncontrolled] = useState<string[]>(() => [...defaultValue]);
  const selected = value ?? uncontrolled;

  function toggle(item: FilterChipItem) {
    if (disabled || item.disabled) return;
    const next = selected.includes(item.value)
      ? selected.filter((entry) => entry !== item.value)
      : [...selected, item.value];
    if (value === undefined) setUncontrolled(next);
    onValueChange?.(next);
  }

  if (variant === 'applied') {
    return (
      <AppliedFilters
        label={label}
        items={items}
        selected={selected}
        onRemove={toggle}
        removeLabel={removeLabel}
        emptyFocusRef={emptyFocusRef}
        disabled={disabled}
        className={className}
      />
    );
  }
  return (
    <ToggleFilters
      label={label}
      items={items}
      selected={selected}
      onToggle={toggle}
      disabled={disabled}
      className={className}
    />
  );
}
