'use client';

import { feedbackKeyboard } from './feedback.js';

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { cornerStyle } from './corners.js';
import { CheckboxGlyph, useCheckboxState } from './checkbox-core.js';
import { fillet } from './core/index.js';
import { useImpulse, type Impulse } from './impulse.js';
import { FilletPaint } from './joint-paint.js';
import { useMotion, useSpring, useSpringEffect } from './motion.js';
import { RollingNumber } from './rolling-number.js';
import { superellipsePath } from './superellipse.js';

const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const limit = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface MorphicCheckboxProps extends Omit<
  ComponentPropsWithoutRef<'input'>,
  'type' | 'children' | 'checked' | 'defaultChecked' | 'onChange' | 'aria-checked'
> {
  /** Accessible name for the checkbox. */
  label: string;
  /** The accepted state, including a partially selected group. */
  checked: boolean | 'mixed';
  onCheckedChange: (checked: boolean) => void;
}

/** A compact controlled checkbox for row and page selection. */
export const MorphicCheckbox = forwardRef<HTMLInputElement, MorphicCheckboxProps>(function MorphicCheckbox(
  { label, checked, onCheckedChange, disabled, readOnly, className, form, ...inputProps },
  forwardedRef,
) {
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLLabelElement>(null);
  const { selected, mixed, request } = useCheckboxState(root, { checked, form, onCheckedChange });
  const { superellipse, reducedMotion } = useMotion();
  useImperativeHandle(forwardedRef, () => input.current!, []);
  useClientLayoutEffect(() => {
    if (input.current) input.current.indeterminate = mixed;
  }, [mixed]);

  return (
    <label
      ref={root}
      {...feedbackKeyboard}
      className={['mp-data-checkbox', disabled && 'mp-data-checkbox--disabled', className]
        .filter(Boolean)
        .join(' ')}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      style={cornerStyle(superellipse)}
    >
      <input
        {...inputProps}
        ref={input}
        type="checkbox"
        className="mp-data-checkbox__input"
        form={form}
        checked={selected}
        aria-checked={mixed ? 'mixed' : selected}
        aria-label={label}
        aria-readonly={inputProps['aria-readonly'] ?? (readOnly || undefined)}
        data-mp-mixed={mixed || undefined}
        disabled={disabled}
        readOnly={readOnly}
        onChange={(event) => {
          const element = event.currentTarget;
          if (readOnly) {
            element.checked = selected;
            element.indeterminate = mixed;
            return;
          }
          request(element.checked);
          // Clicking a mixed native checkbox clears indeterminate before the
          // change event. A host may decline the change or respond later.
          queueMicrotask(() => {
            if (element.isConnected) element.indeterminate = element.hasAttribute('data-mp-mixed');
          });
        }}
      />
      <span className="mp-data-checkbox__box" aria-hidden="true">
        <CheckboxGlyph selected={selected} mixed={mixed} />
      </span>
    </label>
  );
});

interface SelectionRailProps {
  selected: boolean;
  joinPrev: boolean;
  joinNext: boolean;
}

/** Paint only the selected material. The checkbox stays at its native location. */
function SelectionRail({ selected, joinPrev, joinNext }: SelectionRailProps) {
  const rail = useRef<HTMLSpanElement>(null);
  const [initial] = useState(selected ? 1 : 0);
  const { reducedMotion } = useMotion();
  useSpringEffect(selected ? 1 : 0, (value) => {
    if (!rail.current) return;
    rail.current.style.opacity = String(limit(value, 0, 1));
    rail.current.style.transform = `scaleY(${0.48 + 0.52 * limit(value, 0, 1.08)})`;
  });
  return (
    <span
      ref={rail}
      aria-hidden="true"
      className="mp-data-rail"
      data-selected={selected || undefined}
      data-join-prev={selected && joinPrev ? '' : undefined}
      data-join-next={selected && joinNext ? '' : undefined}
      data-reduced-motion={reducedMotion || undefined}
      style={{ opacity: initial, transform: `scaleY(${0.48 + 0.52 * initial})` }}
    />
  );
}

type Rect = { x: number; y: number; width: number; height: number };
type DockLayout = { width: number; height: number; count: Rect; actions: Rect };
type SelectionAction = {
  id: string;
  label: string;
  disabled?: boolean;
  destructive?: boolean;
  icon?: ReactNode;
};

interface SelectionDockProps {
  count: number;
  actions: readonly SelectionAction[];
  onAction: (id: string) => void;
  onClear: () => void;
  onExitFocus?: () => void;
  language?: 'en' | 'zh';
}

function equalRect(a: Rect, b: Rect) {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

/** Keep material coordinates tied to the actual, untransformed button boxes. */
function useDockLayout(
  outer: RefObject<HTMLDivElement | null>,
  count: RefObject<HTMLDivElement | null>,
  actions: RefObject<HTMLDivElement | null>,
  active: boolean,
  revision: unknown,
) {
  const [layout, setLayout] = useState<DockLayout | null>(null);
  useClientLayoutEffect(() => {
    const element = outer.current;
    const left = count.current;
    const right = actions.current;
    if (!element || !left || !right || !active) return;
    let disposed = false;
    let frame = 0;
    const view = element.ownerDocument.defaultView;
    const measure = () => {
      frame = 0;
      if (disposed) return;
      const bounds = element.getBoundingClientRect();
      const rect = (node: HTMLElement): Rect => {
        const box = node.getBoundingClientRect();
        return { x: box.left - bounds.left, y: box.top - bounds.top, width: box.width, height: box.height };
      };
      const next = { width: bounds.width, height: bounds.height, count: rect(left), actions: rect(right) };
      if (!next.width || !next.height) return;
      setLayout((current) =>
        current &&
        current.width === next.width &&
        current.height === next.height &&
        equalRect(current.count, next.count) &&
        equalRect(current.actions, next.actions)
          ? current
          : next,
      );
    };
    const schedule = () => {
      if (!disposed && !frame && view) frame = view.requestAnimationFrame(measure);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(element);
    observer?.observe(left);
    observer?.observe(right);
    // A direction or layout change can move the controls without resizing them.
    const mutation = typeof MutationObserver === 'undefined' ? null : new MutationObserver(schedule);
    for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
      mutation?.observe(ancestor, { attributes: true, attributeFilter: ['dir', 'class', 'style'] });
    }
    view?.addEventListener('resize', schedule);
    element.ownerDocument.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      disposed = true;
      observer?.disconnect();
      mutation?.disconnect();
      view?.removeEventListener('resize', schedule);
      if (frame && view) view.cancelAnimationFrame(frame);
    };
  }, [outer, count, actions, active, revision]);
  return layout;
}

function DockPaint({
  layout,
  progress,
  impulse,
}: {
  layout: DockLayout;
  progress: number;
  impulse: Impulse;
}) {
  const { radius, fusionBlur, superellipse } = useMotion();
  const fraction = limit(progress, 0, 1.08);
  const count = layout.count;
  const actions = layout.actions;
  const direction = actions.x >= count.x ? 1 : -1;
  const actionOffset = -direction * (1 - fraction) * Math.min(12, actions.width / 4);
  const moving = { ...actions, x: actions.x + actionOffset };
  const [left, right] = count.x <= moving.x ? [count, moving] : [moving, count];
  const x1 = left.x + left.width - left.height / 2;
  const y1 = left.y + left.height / 2;
  const x2 = right.x + right.height / 2;
  const y2 = right.y + right.height / 2;
  // The two circles are the real end caps of the surfaces. A wrapped dock
  // keeps its two separate surfaces rather than joining across rows.
  const sameRow = Math.abs(y1 - y2) < 1 && left.width >= left.height && right.width >= right.height;
  // A confirmed count change gives the receiving material a brief response.
  // The two end caps and all interactive controls stay fixed.
  const bridgeRadius = radius * (1 + impulse.sample(0) * 0.2);
  const bridge = sameRow ? fillet(x1, y1, left.height / 2, x2, y2, right.height / 2, bridgeRadius) : null;
  const leftPath = superellipsePath(
    left.width,
    left.height,
    superellipse,
    left.height / 2,
    left.height / 2,
    0,
    'both',
  );
  const rightPath = superellipsePath(
    right.width,
    right.height,
    superellipse,
    right.height / 2,
    right.height / 2,
    0,
    'both',
  );
  return (
    <svg
      className="mp-data-dock__paint"
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      preserveAspectRatio="none"
      data-mp-progress={fraction.toFixed(3)}
      data-mp-pulse={impulse.active ? '' : undefined}
    >
      <g fill="var(--mp-soft)" opacity={limit(progress * 1.8, 0, 1)}>
        {bridge && (
          <FilletPaint
            bridge={bridge}
            first={{ x: x1, y: y1 }}
            second={{ x: x2, y: y2 }}
            blur={fusionBlur}
            release={1 - limit(progress, 0, 1)}
          />
        )}
        <path d={leftPath} transform={`translate(${left.x} ${left.y})`} />
        <path
          d={rightPath}
          transform={`translate(${right.x + right.width} ${right.y + right.height}) rotate(180)`}
        />
      </g>
    </svg>
  );
}

/** The selected count and available host actions share a short-lived surface. */
function SelectionDock({
  count,
  actions,
  onAction,
  onClear,
  onExitFocus,
  language = 'en',
}: SelectionDockProps) {
  const active = Number.isFinite(count) && count > 0;
  const { radius, reducedMotion, superellipse } = useMotion();
  const fraction = useSpring(active ? 1 : 0);
  const impulse = useImpulse(active, count);
  const outer = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const focusInside = useRef(false);
  const activeRef = useRef(active);
  const wasActive = useRef(active);
  if (active) lastCount.current = count;
  const gap = Math.min(8, Math.max(0, radius * 0.65));
  const revision = `${lastCount.current}:${language}:${gap}:${actions.map((action) => action.id + action.label).join('|')}`;
  const layout = useDockLayout(outer, countRef, actionsRef, active, revision);
  useClientLayoutEffect(() => {
    const document = outer.current?.ownerDocument;
    if (!document) return;
    activeRef.current = active;
    if (active && !wasActive.current) {
      restoreFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    } else if (
      !active &&
      wasActive.current &&
      (focusInside.current || outer.current?.contains(document.activeElement))
    ) {
      if (onExitFocus) onExitFocus();
      else if (restoreFocus.current?.isConnected) restoreFocus.current.focus();
      focusInside.current = false;
    }
    wasActive.current = active;
  }, [active, onExitFocus]);
  const hidden = !active && (reducedMotion || fraction <= 0.001);
  const visible = active ? limit(fraction * 1.8, 0, 1) : 0;

  return (
    <div
      {...feedbackKeyboard}
      ref={outer}
      className="mp-data-dock"
      role="group"
      aria-label={language === 'zh' ? '批量操作' : 'Batch actions'}
      aria-hidden={!active || undefined}
      hidden={hidden}
      data-ready={!!layout || undefined}
      data-reduced-motion={reducedMotion || undefined}
      style={{ ...cornerStyle(superellipse), gap }}
      onFocusCapture={(event) => {
        if (
          event.relatedTarget instanceof HTMLElement &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          restoreFocus.current = event.relatedTarget;
        }
        focusInside.current = true;
      }}
      onBlurCapture={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          focusInside.current = false;
        if (!event.relatedTarget) {
          queueMicrotask(() => {
            const document = outer.current?.ownerDocument;
            if (activeRef.current && document && !outer.current?.contains(document.activeElement))
              focusInside.current = false;
          });
        }
      }}
    >
      {layout && <DockPaint layout={layout} progress={fraction} impulse={impulse} />}
      <div ref={countRef} className="mp-data-dock__count" style={{ opacity: visible }}>
        <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true" focusable="false">
          <path
            d="M3.2 8.1 6.5 11.1 12.8 4.8"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span role="status" aria-live="polite" dir="ltr">
          {language === 'zh' ? '已选择 ' : ''}
          <RollingNumber
            value={lastCount.current}
            locale={language === 'zh' ? 'zh-CN' : 'en-US'}
            stagger={0}
          />
          {language === 'zh' ? ' 项' : ' selected'}
        </span>
      </div>
      <div ref={actionsRef} className="mp-data-dock__actions" style={{ opacity: visible }}>
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            className="mp-data-dock__action"
            data-destructive={action.destructive || undefined}
            disabled={!active || action.disabled}
            tabIndex={active ? undefined : -1}
            onClick={() => {
              if (active && !action.disabled) onAction(action.id);
            }}
          >
            {action.icon && (
              <span className="mp-data-dock__icon" aria-hidden="true">
                {action.icon}
              </span>
            )}
            {action.label}
          </button>
        ))}
        <span className="mp-data-dock__divider" aria-hidden="true" />
        <button
          type="button"
          className="mp-data-dock__clear"
          aria-label={language === 'zh' ? '清除选择' : 'Clear selection'}
          title={language === 'zh' ? '清除选择' : 'Clear selection'}
          disabled={!active}
          tabIndex={active ? undefined : -1}
          onClick={onClear}
        >
          <svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true" focusable="false">
            <path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export { SelectionRail, SelectionDock };
