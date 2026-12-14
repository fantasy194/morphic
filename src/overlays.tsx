'use client';

import * as React from 'react';
import { Menu } from '@base-ui/react/menu';
import { Popover } from '@base-ui/react/popover';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { Select as BaseSelect } from '@base-ui/react/select';
import { useFormReset } from './form-state.js';
import { useMotion, useSpring } from './motion.js';

/** A menu action. The label is always exposed to assistive technology. */
export interface LiquidMenuItem {
  value: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface LiquidMenuProps {
  label: string;
  items: LiquidMenuItem[];
  onSelect?: (value: string) => void;
  className?: string;
}

function PlusIcon({ progress }: { progress: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="mp-plus-icon"
      style={{ transform: `rotate(${45 * progress}deg)` }}
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m7 10 5 5 5-5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

type Origin = { x: number; y: number; width: number; height: number };
const useClientLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

/**
 * A compact radial action menu. Up to four actions emerge from the trigger.
 * Larger sets use a readable list instead of shrinking interactive targets.
 */
export function LiquidMenu({ label, items, onSelect, className }: LiquidMenuProps) {
  const [open, setOpen] = React.useState(false);
  const { reducedMotion } = useMotion();
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popupRef = React.useRef<HTMLDivElement>(null);
  const [origin, setOrigin] = React.useState<Origin>({ x: 24, y: 166, width: 190, height: 190 });
  const radial = items.length <= 4;
  const filterId = `mp-menu-goo-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const radialOpen = open && radial;

  // The filter and action hit areas share exactly the same spring positions.
  // Always call the same hooks, even when the number of actions changes.
  // The first spring also drives the surface when a longer menu uses a list.
  const p0 = useSpring(open ? 1 : 0, { from: 0 });
  const p1 = useSpring(radialOpen ? 1 : 0, { from: 0, delay: radialOpen ? 30 : 0 });
  const p2 = useSpring(radialOpen ? 1 : 0, { from: 0, delay: radialOpen ? 60 : 0 });
  const p3 = useSpring(radialOpen ? 1 : 0, { from: 0, delay: radialOpen ? 90 : 0 });
  const progress = [p0, p1, p2, p3];

  useClientLayoutEffect(() => {
    if (!open || !radial) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const trigger = triggerRef.current?.getBoundingClientRect();
      const popup = popupRef.current?.getBoundingClientRect();
      if (!trigger || !popup || !popup.width || !popup.height) return;
      const next = {
        x: trigger.left + trigger.width / 2 - popup.left,
        y: trigger.top + trigger.height / 2 - popup.top,
        width: popup.width,
        height: popup.height,
      };
      setOrigin((previous) =>
        Math.abs(previous.x - next.x) < 0.25 &&
        Math.abs(previous.y - next.y) < 0.25 &&
        previous.width === next.width &&
        previous.height === next.height
          ? previous
          : next,
      );
    };
    const scheduleMeasure = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    // Floating positioning is calculated after mount; sample once more next frame.
    measure();
    scheduleMeasure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure);
    if (popupRef.current) observer?.observe(popupRef.current);
    if (triggerRef.current) observer?.observe(triggerRef.current);
    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [open, radial]);

  const rightward = origin.x <= origin.width / 2;
  const downward = origin.y <= origin.height / 2;
  const radius = Math.min(96, Math.max(42, origin.width - 48), Math.max(42, origin.height - 48));
  const points = items.slice(0, 4).map((_, index) => {
    const angle = items.length === 1 ? Math.PI / 4 : ((index / (items.length - 1)) * Math.PI) / 2;
    const xSign = rightward ? 1 : -1;
    const ySign = downward ? 1 : -1;
    const t = Math.max(0, Math.min(progress[index], 1.12));
    return {
      x: origin.x + xSign * radius * Math.sin(angle) * t,
      y: origin.y + ySign * radius * Math.cos(angle) * t,
      t,
    };
  });

  return (
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger
        ref={triggerRef}
        className={['mp-radial-trigger', className].filter(Boolean).join(' ')}
        aria-label={label}
        disabled={items.length === 0}
      >
        <PlusIcon progress={p0} />
      </Menu.Trigger>
      <Menu.Portal>
        {radial ? (
          <Menu.Positioner
            className="mp-radial-positioner"
            side="top"
            align="start"
            sideOffset={-48}
            collisionPadding={8}
          >
            <Menu.Popup
              ref={popupRef}
              className="mp-radial-popup"
              aria-label={label}
              data-mp-reduced-motion={reducedMotion || undefined}
            >
              <svg
                className="mp-radial-shapes"
                viewBox={`0 0 ${origin.width} ${origin.height}`}
                aria-hidden="true"
              >
                <defs>
                  <filter
                    id={filterId}
                    x="-25%"
                    y="-25%"
                    width="150%"
                    height="150%"
                    colorInterpolationFilters="sRGB"
                  >
                    <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
                    <feColorMatrix
                      in="blur"
                      type="matrix"
                      values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"
                    />
                  </filter>
                </defs>
                <g filter={`url(#${filterId})`} fill="var(--mp-accent)">
                  <circle cx={origin.x} cy={origin.y} r="24" />
                  {points.map((point, index) => (
                    <circle key={items[index].value} cx={point.x} cy={point.y} r="21" />
                  ))}
                </g>
                <g
                  className="mp-radial-source-icon"
                  transform={`translate(${origin.x} ${origin.y}) rotate(45)`}
                >
                  <path d="M0 -7v14M-7 0H7" />
                </g>
              </svg>
              {points.map((point, index) => {
                const item = items[index];
                return (
                  <Menu.Item
                    key={item.value}
                    className="mp-radial-item"
                    label={item.label}
                    aria-label={item.label}
                    disabled={item.disabled}
                    data-tip-side={point.x > origin.width / 2 ? 'left' : 'right'}
                    onClick={() => onSelect?.(item.value)}
                    style={{
                      left: point.x,
                      top: point.y,
                      opacity: Math.min(1, Math.max(0, (point.t - 0.12) * 2.2)),
                      pointerEvents: open && point.t > 0.48 ? 'auto' : 'none',
                    }}
                  >
                    {item.icon ?? (
                      <span className="mp-radial-initial" aria-hidden="true">
                        {Array.from(item.label.trim())[0]?.toUpperCase()}
                      </span>
                    )}
                    <span className="mp-radial-caption" aria-hidden="true">
                      {item.label}
                    </span>
                  </Menu.Item>
                );
              })}
            </Menu.Popup>
          </Menu.Positioner>
        ) : (
          <Menu.Positioner
            className="mp-overlay-positioner"
            sideOffset={8}
            align="start"
            collisionPadding={8}
          >
            <Menu.Popup
              className="mp-menu-popup"
              aria-label={label}
              style={{ transform: `scale(${0.94 + Math.max(0, Math.min(p0, 1.12)) * 0.06})` }}
              data-mp-reduced-motion={reducedMotion || undefined}
            >
              {items.map((item) => (
                <Menu.Item
                  key={item.value}
                  className="mp-menu-item"
                  disabled={item.disabled}
                  onClick={() => onSelect?.(item.value)}
                >
                  {item.icon && <span className="mp-menu-item-icon">{item.icon}</span>}
                  {item.label}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        )}
      </Menu.Portal>
    </Menu.Root>
  );
}

function useControllableOpen(
  open: boolean | undefined,
  defaultOpen: boolean | undefined,
  onOpenChange: ((open: boolean) => void) | undefined,
) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen ?? false);
  const current = open ?? internalOpen;
  const change = (next: boolean) => {
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };
  return [current, change] as const;
}

export interface MorphingPopoverProps {
  trigger: React.ReactNode;
  /** Accessible name for an icon-only trigger. */
  triggerLabel?: string;
  title: React.ReactNode;
  children: React.ReactNode;
  closeLabel?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

interface PopoverAnchorBox {
  x: number;
  y: number;
  width: number;
  height: number;
  popupWidth: number;
  popupHeight: number;
}

/** A non-modal surface that grows from its trigger. */
export function MorphingPopover({
  trigger,
  triggerLabel,
  title,
  children,
  closeLabel = 'Close popover',
  open,
  defaultOpen,
  onOpenChange,
}: MorphingPopoverProps) {
  const [isOpen, changeOpen] = useControllableOpen(open, defaultOpen, onOpenChange);
  const { reducedMotion } = useMotion();
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popupRef = React.useRef<HTMLDivElement>(null);
  const [anchorBox, setAnchorBox] = React.useState<PopoverAnchorBox | null>(null);
  const [visibleFocus, setVisibleFocus] = React.useState(false);
  // If a keyboard user enters the popup during its opening, make the whole
  // surface visible immediately so focus is never shown over empty space.
  const progress = useSpring(isOpen ? 1 : 0, { from: isOpen ? 1 : 0, immediate: isOpen && visibleFocus });
  const p = Math.max(0, Math.min(progress, 1.02));

  React.useEffect(() => {
    if (!isOpen) setVisibleFocus(false);
  }, [isOpen]);
  React.useEffect(() => {
    if (!isOpen && progress === 0) setAnchorBox(null);
  }, [isOpen, progress]);

  useClientLayoutEffect(() => {
    if (!isOpen) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const triggerElement = triggerRef.current;
      const popupElement = popupRef.current;
      if (!triggerElement || !popupElement) return;
      const triggerRect = triggerElement.getBoundingClientRect();
      const popupRect = popupElement.getBoundingClientRect();
      if (!triggerRect.width || !triggerRect.height || !popupRect.width || !popupRect.height) return;
      const side = popupElement.dataset.side;
      const style = getComputedStyle(popupElement);
      const anchorWidth = parseFloat(style.getPropertyValue('--anchor-width'));
      const anchorHeight = parseFloat(style.getPropertyValue('--anchor-height'));
      if (!anchorWidth || !anchorHeight) return;
      const width = Math.min(anchorWidth, popupRect.width);
      const height = Math.min(anchorHeight, popupRect.height);
      const clamp = (number: number, max: number) => Math.max(0, Math.min(number, max));
      const x =
        side === 'right'
          ? 0
          : side === 'left'
            ? popupRect.width - width
            : clamp(triggerRect.left - popupRect.left, popupRect.width - width);
      const y =
        side === 'bottom'
          ? 0
          : side === 'top'
            ? popupRect.height - height
            : clamp(triggerRect.top - popupRect.top, popupRect.height - height);
      const next = { x, y, width, height, popupWidth: popupRect.width, popupHeight: popupRect.height };
      setAnchorBox((previous) =>
        previous &&
        Object.keys(next).every(
          (key) =>
            Math.abs(previous[key as keyof PopoverAnchorBox] - next[key as keyof PopoverAnchorBox]) < 0.25,
        )
          ? previous
          : next,
      );
    };
    const scheduleMeasure = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    // Base UI may update the Positioner after mount or during collision checks.
    scheduleMeasure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure);
    if (triggerRef.current) observer?.observe(triggerRef.current);
    if (popupRef.current) observer?.observe(popupRef.current);
    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [isOpen]);

  const surfaceStyle: React.CSSProperties = anchorBox
    ? {
        left: anchorBox.x * (1 - p),
        top: anchorBox.y * (1 - p),
        width: anchorBox.width + (anchorBox.popupWidth - anchorBox.width) * p,
        height: anchorBox.height + (anchorBox.popupHeight - anchorBox.height) * p,
      }
    : { visibility: reducedMotion || p >= 1 ? 'visible' : 'hidden' };
  const contentOpacity = Math.max(0, Math.min(1, (p - 0.28) / 0.52));
  return (
    <Popover.Root open={isOpen} onOpenChange={changeOpen}>
      <Popover.Trigger ref={triggerRef} className="mp-overlay-trigger" aria-label={triggerLabel}>
        {trigger}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="mp-overlay-positioner" sideOffset={0} align="end" collisionPadding={8}>
          <Popover.Popup
            ref={popupRef}
            className="mp-popover-popup"
            data-mp-reduced-motion={reducedMotion || undefined}
            data-mp-focus-visible={(isOpen && visibleFocus) || undefined}
            onFocusCapture={(event) => {
              if (event.target instanceof Element && event.target.matches(':focus-visible'))
                setVisibleFocus(true);
            }}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setVisibleFocus(false);
            }}
          >
            <span className="mp-popover-surface" aria-hidden="true" style={surfaceStyle} />
            <div
              className="mp-popover-inner"
              style={{
                opacity: contentOpacity,
                pointerEvents: isOpen && contentOpacity > 0.9 ? 'auto' : 'none',
              }}
            >
              <div className="mp-overlay-heading">
                <Popover.Title className="mp-overlay-title">{title}</Popover.Title>
                <Popover.Close className="mp-overlay-close" aria-label={closeLabel}>
                  <CloseIcon />
                </Popover.Close>
              </div>
              <div className="mp-popover-content">{children}</div>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export interface DialogProps {
  trigger: React.ReactNode;
  /** Accessible name for an icon-only trigger. */
  triggerLabel?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  closeLabel?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** An accessible modal dialog with interruptible surface motion. */
export function Dialog({
  trigger,
  triggerLabel,
  title,
  description,
  children,
  closeLabel = 'Close dialog',
  open,
  defaultOpen,
  onOpenChange,
}: DialogProps) {
  const [isOpen, changeOpen] = useControllableOpen(open, defaultOpen, onOpenChange);
  const { reducedMotion } = useMotion();
  const progress = useSpring(isOpen ? 1 : 0, { from: isOpen ? 1 : 0 });
  const p = Math.max(0, Math.min(progress, 1.12));
  return (
    <BaseDialog.Root open={isOpen} onOpenChange={changeOpen}>
      <BaseDialog.Trigger className="mp-overlay-trigger" aria-label={triggerLabel}>
        {trigger}
      </BaseDialog.Trigger>
      <BaseDialog.Portal>
        <BaseDialog.Backdrop
          className="mp-dialog-backdrop"
          data-mp-reduced-motion={reducedMotion || undefined}
        />
        <BaseDialog.Viewport className="mp-dialog-viewport">
          <BaseDialog.Popup
            className="mp-dialog-popup"
            style={{ transform: `translateY(${(1 - p) * 12}px) scale(${0.96 + p * 0.04})` }}
            data-mp-reduced-motion={reducedMotion || undefined}
          >
            <div className="mp-overlay-heading">
              <BaseDialog.Title className="mp-overlay-title">{title}</BaseDialog.Title>
              <BaseDialog.Close className="mp-overlay-close" aria-label={closeLabel}>
                <CloseIcon />
              </BaseDialog.Close>
            </div>
            {description && (
              <BaseDialog.Description className="mp-dialog-description">{description}</BaseDialog.Description>
            )}
            <div className="mp-dialog-content">{children}</div>
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

export interface SelectItem {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  label: string;
  items: SelectItem[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  form?: string;
  disabled?: boolean;
  placeholder?: string;
}

/** A labelled, form-compatible single-choice select. */
export function Select({
  label,
  items,
  value,
  defaultValue,
  onValueChange,
  name,
  form,
  disabled,
  placeholder = 'Select an option',
}: SelectProps) {
  const [open, setOpen] = React.useState(false);
  const { reducedMotion } = useMotion();
  const initialValue = React.useRef(defaultValue ?? null);
  const [uncontrolled, setUncontrolled] = React.useState<string | null>(initialValue.current);
  const currentValue = value === undefined ? uncontrolled : value;
  const inputRef = React.useRef<HTMLInputElement>(null);
  useFormReset(
    inputRef,
    form,
    () => {
      const input = inputRef.current;
      if (!input) return;
      const next = value === undefined ? initialValue.current : value;
      const previous = input.value;
      input.defaultValue = next ?? '';
      input.value = previous;
    },
    () => {
      const next = value === undefined ? initialValue.current : value;
      if (value === undefined) setUncontrolled(next);
      if (inputRef.current) inputRef.current.value = next ?? '';
    },
  );

  const progress = useSpring(open ? 1 : 0, { from: 0 });
  const scale = 0.94 + Math.max(0, Math.min(progress, 1.12)) * 0.06;
  return (
    <BaseSelect.Root
      items={items}
      value={currentValue}
      onValueChange={(next) => {
        if (value === undefined) setUncontrolled(next);
        if (next !== null) onValueChange?.(next);
      }}
      inputRef={inputRef}
      name={name}
      form={form}
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
    >
      <div className="mp-select-field">
        <BaseSelect.Label className="mp-select-label">{label}</BaseSelect.Label>
        <BaseSelect.Trigger className="mp-select-trigger">
          <BaseSelect.Value placeholder={placeholder} />
          <BaseSelect.Icon className="mp-select-chevron">
            <ChevronIcon />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
      </div>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          className="mp-overlay-positioner"
          sideOffset={6}
          align="start"
          collisionPadding={8}
        >
          <BaseSelect.Popup
            className="mp-select-popup"
            style={{ transform: `scale(${scale})` }}
            data-mp-reduced-motion={reducedMotion || undefined}
          >
            <BaseSelect.List className="mp-select-list">
              {items.map((item) => (
                <BaseSelect.Item
                  key={item.value}
                  value={item.value}
                  disabled={item.disabled}
                  className="mp-select-item"
                >
                  <BaseSelect.ItemText>{item.label}</BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator className="mp-select-check">
                    <CheckIcon />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
