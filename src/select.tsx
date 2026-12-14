'use client';

import * as React from 'react';
import { Select as BaseSelect } from '@base-ui/react/select';
import { cornerStyle } from './corners.js';
import { useFormReset } from './form-state.js';
import { useMotion, useSpring } from './motion.js';

import { SharedElement, SharedLayout } from './layout.js';
import { ChoiceSurface, FieldSurface, gap, ramp } from './select-surface.js';

function ChevronIcon({ progress }: { progress: number }) {
  const side = 9.5 + 5 * progress;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={`M7 ${side} L12 ${24 - side} L17 ${side}`} />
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

export interface SelectItem {
  value: string;
  label: string;
  /** Decorative only. The option label stays available for typeahead. */
  icon?: React.ReactNode;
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
  className?: string;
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
  className,
  placeholder = 'Select an option',
}: SelectProps) {
  const [open, setOpen] = React.useState(false);
  const { reducedMotion, stiffness, superellipse } = useMotion();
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

  const actions = React.useRef<BaseSelect.Root.Actions>(null);
  const field = React.useRef<HTMLDivElement>(null);
  const popup = React.useRef<HTMLDivElement>(null);
  // Pointer focus can defer a trigger press until the next frame. Escape
  // during that gap must cancel only the matching open request.
  const pendingPress = React.useRef<{ event: MouseEvent; canceled: boolean } | null>(null);
  // A pointer request accepted in a frame callback can still be waiting for
  // React to commit. Escape on the trigger must cover this interval too.
  const requestedOpen = React.useRef(false);
  // Some touch browsers omit the synthetic click on blank, non-interactive
  // surfaces. Finish an outside tap on pointerup, preserving scroll gestures.
  React.useEffect(() => {
    if (!open || !field.current) return;
    const doc = field.current.ownerDocument;
    let start: PointerEvent | undefined;
    const outside = (e: PointerEvent) => {
      const path = e.composedPath();
      return !path.includes(field.current!) && !path.includes(popup.current!);
    };
    const down = (e: PointerEvent) => {
      start = e.pointerType === 'touch' && e.isPrimary && outside(e) ? e : undefined;
    };
    const cancel = () => {
      start = undefined;
    };
    const up = (e: PointerEvent) => {
      if (
        start &&
        e.pointerId === start.pointerId &&
        outside(e) &&
        Math.hypot(start.clientX - e.clientX, start.clientY - e.clientY) < 8
      )
        actions.current?.close();
      cancel();
    };
    doc.addEventListener('pointerdown', down, true);
    doc.addEventListener('pointerup', up, true);
    doc.addEventListener('pointercancel', cancel, true);
    return () => {
      doc.removeEventListener('pointerdown', down, true);
      doc.removeEventListener('pointerup', up, true);
      doc.removeEventListener('pointercancel', cancel, true);
    };
  }, [open]);
  const closing = React.useRef(false);
  const progress = useSpring(open ? 1 : 0, { from: 0, stiffness: stiffness * 0.63 });
  const p = Math.min(1, Math.max(0, progress));
  React.useEffect(() => {
    if (!open && closing.current && (p < 0.001 || reducedMotion)) {
      closing.current = false;
      actions.current?.unmount();
    }
  }, [open, p, reducedMotion]);

  const choice = items.find((item) => item.value === currentValue);
  const options = React.useMemo(
    () =>
      items.map((item, index) => (
        <BaseSelect.Item
          key={item.value}
          value={item.value}
          label={item.label}
          disabled={item.disabled}
          className="mp-select-item"
          style={
            {
              '--mp-row': Math.min(index, 5),
              '--mp-reverse-row': Math.min(items.length - 1 - index, 5),
            } as React.CSSProperties
          }
          render={(props, state) => (
            <div {...props}>
              {state.highlighted && !state.disabled && (
                <SharedElement aria-hidden="true" layoutId="option" className="mp-select-highlight" />
              )}
              {props.children}
            </div>
          )}
        >
          {item.icon && (
            <span className="mp-select-glyph" aria-hidden="true">
              {item.icon}
            </span>
          )}
          <BaseSelect.ItemText className="mp-select-name">{item.label}</BaseSelect.ItemText>
          <BaseSelect.ItemIndicator className="mp-select-check">
            <CheckIcon />
          </BaseSelect.ItemIndicator>
        </BaseSelect.Item>
      )),
    [items],
  );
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
      modal={false}
      open={open}
      actionsRef={actions}
      onOpenChange={(next, details) => {
        const press = pendingPress.current;
        pendingPress.current = null;
        if (next && press?.canceled && press.event === details.event) {
          details.cancel();
          return;
        }
        requestedOpen.current = next;
        closing.current = !next && !reducedMotion;
        if (closing.current) details.preventUnmountOnClose();
        setOpen(next);
      }}
    >
      <div
        ref={field}
        className={['mp-select-field', className].filter(Boolean).join(' ')}
        style={{ ...cornerStyle(superellipse), '--mp-open': p } as React.CSSProperties}
      >
        <BaseSelect.Label className="mp-select-label">{label}</BaseSelect.Label>
        <BaseSelect.Trigger
          className="mp-select-trigger"
          onMouseDownCapture={(event) => {
            if (!disabled && !open && event.button === 0) {
              pendingPress.current = { event: event.nativeEvent, canceled: false };
            }
          }}
          onKeyDownCapture={(event) => {
            const press = pendingPress.current;
            if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
            if (!press && !requestedOpen.current && !open) return;
            if (press) press.canceled = true;
            event.preventDefault();
            event.stopPropagation();
            if (open) actions.current?.close();
            else if (requestedOpen.current) {
              requestedOpen.current = false;
              setOpen(false);
            }
          }}
        >
          <FieldSurface progress={p} />
          {choice?.icon && (
            <span className="mp-select-glyph" aria-hidden="true">
              {choice.icon}
            </span>
          )}
          <BaseSelect.Value className="mp-select-name" placeholder={placeholder} />
          <BaseSelect.Icon className="mp-select-chevron">
            <ChevronIcon progress={progress} />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
      </div>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          className="mp-select-positioner"
          alignItemWithTrigger={false}
          sideOffset={gap}
          align="start"
          collisionPadding={8}
        >
          <BaseSelect.Popup
            ref={popup}
            className="mp-select-popup"
            data-phase={open ? 'open' : 'returning'}
            style={
              {
                ...cornerStyle(superellipse),
                '--mp-reveal': p,
                '--mp-inset': `calc((100% + ${gap}px) * ${1 - p})`,
                '--mp-spread': `calc((100% - 48px) * ${1 - ramp(0.08, 0.67, p)})`,
              } as React.CSSProperties
            }
          >
            <ChoiceSurface progress={progress} />
            <BaseSelect.List className="mp-select-list">
              <SharedLayout>{options}</SharedLayout>
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
