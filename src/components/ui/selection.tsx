'use client';

import { useMorphicDensity } from '../../primitives/density.js';
import {
  forwardRef,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';
import { Radio } from '@base-ui/react/radio';
import { RadioGroup as BaseRadioGroup } from '@base-ui/react/radio-group';
import { Tabs } from '@base-ui/react/tabs';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { FieldLabel } from './field-label.js';
import { useSurfaceTravel } from '../../motion/use-surface-travel.js';
import { ActivityProvider } from '../../hooks/activity.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { selectionOutline } from '../../lib/geometry/selection-outline.js';
import { useRadioState } from '../../hooks/form-state.js';
import { feedbackKeyboard } from '../../motion/feedback.js';

const selectionRailVariants = cva(
  'mp:relative mp:isolate mp:box-border mp:inline-flex mp:items-stretch mp:min-w-0 mp:max-w-full mp:overflow-x-auto mp:gap-0.5 mp:bg-secondary mp:text-muted-foreground mp:font-control mp:align-middle',
  { variants: { size: { default: 'mp:p-1', compact: 'mp:p-[3px]' } }, defaultVariants: { size: 'default' } },
);

const selectionItemVariants = cva(
  'mp:relative mp:z-1 mp:inline-grid mp:place-items-center mp:box-border mp:flex-[1_0_auto] mp:bg-transparent mp:text-inherit mp:font-control mp:font-semibold mp:border-0 mp:cursor-pointer mp:select-none',
  {
    variants: {
      presentation: { segment: 'mp-segment', tab: 'mp-tab' },
      size: {
        default: 'mp:min-w-[42px] mp:min-h-control-sm mp:px-3.5 mp:py-0 mp:text-copy mp:leading-control',
        compact:
          'mp:min-w-control-sm mp:min-h-[26px] mp:px-2.5 mp:py-0 mp:text-control-sm mp:leading-control',
      },
    },
    compoundVariants: [{ presentation: 'tab', class: 'mp:min-h-[42px]' }],
    defaultVariants: { presentation: 'segment', size: 'default' },
  },
);

const tabsVariants = cva('mp-tabs mp:min-w-0 mp:text-foreground mp:font-control', {
  variants: {
    orientation: {
      horizontal: 'mp-tabs--horizontal',
      vertical: 'mp-tabs--vertical mp:flex mp:flex-wrap mp:items-start mp:gap-4',
    },
  },
  defaultVariants: { orientation: 'horizontal' },
});

export interface Choice {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

interface SelectionProps {
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
  /** Set both the visual and keyboard direction for this selection. */
  dir?: 'ltr' | 'rtl';
}

export type RadioItem = Choice;

export interface RadioGroupProps extends Omit<SelectionProps, 'value' | 'defaultValue'> {
  items: readonly RadioItem[];
  name?: string;
  form?: string;
  disabled?: boolean;
  value?: string | null;
  defaultValue?: string | null;
  readOnly?: boolean;
  required?: boolean;
  /** Show the options on one track with a travelling selection. */
  segmented?: boolean;
  /** Compact rows and segmented tracks fit a 32px desktop form. */
  size?: 'default' | 'compact';
}

export type SegmentedControlProps = Omit<RadioGroupProps, 'segmented'>;

type Bounds = { left: number; top: number; width: number; height: number };
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// The border box may be fractional. Rounding it to offsetWidth inflates
// the gap on just one end of the track, especially at high pixel ratios.
function railMetrics(group: HTMLElement) {
  const groupRect = group.getBoundingClientRect();
  const style = getComputedStyle(group);
  const width = parseFloat(style.width) || group.offsetWidth;
  const height = parseFloat(style.height) || group.offsetHeight;
  const scaleX = width ? groupRect.width / width : 1;
  const scaleY = height ? groupRect.height / height : 1;
  return { groupRect, style, scaleX, scaleY };
}

// A narrow end item cannot contain the normal inset of a wider outer corner.
// Limit both surfaces to the same feasible x radius, without altering typical
// controls whose end items already have enough room.
function railCornerRadius(group: HTMLElement, boxes: DOMRect[], style: CSSStyleDeclaration, scaleX: number) {
  const width = parseFloat(style.width) || group.offsetWidth;
  const height = parseFloat(style.height) || group.offsetHeight;
  const sorted = [...boxes].sort((a, b) => a.left - b.left);
  const left = sorted[0];
  const right = sorted[sorted.length - 1];
  return Math.min(
    width / 2,
    height * 0.625,
    left ? left.width / (2 * scaleX) + (parseFloat(style.paddingLeft) || 0) : Infinity,
    right ? right.width / (2 * scaleX) + (parseFloat(style.paddingRight) || 0) : Infinity,
  );
}

// Clip the viewport, not the scrollable content. A rail has an outline even
// without a selected item. Rebuild when the track, end labels or profile change.
function useTrackOutline(
  ref: RefObject<HTMLElement | null> | null,
  items: readonly Choice[],
  size: RadioGroupProps['size'] = 'default',
) {
  const { superellipse } = useMotion();
  // Inline item arrays often change identity on every render. ResizeObserver
  // handles changes to labels. Reconnect only when the keyed elements change.
  const keys = ref ? JSON.stringify(items.map((item) => item.value)) : '';
  useClientLayoutEffect(() => {
    const rail = ref?.current;
    if (!rail) return;
    const choices = Array.from(rail.querySelectorAll<HTMLElement>(':scope > .mp-tab, :scope > .mp-segment'));
    const measure = () => {
      const { style, scaleX, scaleY } = railMetrics(rail);
      if (!scaleX || !scaleY) return;
      const boxes = choices.map((item) => item.getBoundingClientRect());
      const maxRadiusX = railCornerRadius(
        rail,
        boxes.filter((box) => box.width && box.height),
        style,
        scaleX,
      );
      const room = Math.min(parseFloat(style.paddingTop), parseFloat(style.paddingBottom));
      const d = selectionOutline(
        parseFloat(style.width),
        parseFloat(style.height),
        0,
        superellipse,
        maxRadiusX,
      );
      if (d) rail.style.setProperty('--mp-selection-clip', `path("${d}")`);

      // The contact face sits inside the white selection. Both offsets start
      // at the rail's original corner, even for a short label or a scaled rail.
      const inset = 2;
      rail.style.setProperty('--mp-contact-inset', `${inset}px`);
      boxes.forEach((box, index) => {
        const face = selectionOutline(
          box.width / scaleX - inset * 2,
          box.height / scaleY - inset * 2,
          room + inset,
          superellipse,
          maxRadiusX,
        );
        if (face) choices[index].style.setProperty('--mp-contact-clip', `path("${face}")`);
      });
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(rail);
    choices.forEach((item) => observer?.observe(item));
    if (!observer) window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      rail.style.removeProperty('--mp-selection-clip');
      rail.style.removeProperty('--mp-contact-inset');
      choices.forEach((item) => item.style.removeProperty('--mp-contact-clip'));
    };
  }, [ref, superellipse, keys, size]);
}

// Measure the actual checked radio. Base UI remains responsible for the
// semantic selection, focus, disabled state, and native form input.
function useCheckedBounds(
  ref: RefObject<HTMLDivElement | null> | null,
  value: string | null,
  items: readonly Choice[],
  size: RadioGroupProps['size'],
) {
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const lastVisible = useRef<{ item: HTMLElement; trackWidth: number; left: number; width: number } | null>(
    null,
  );
  useClientLayoutEffect(() => {
    const group = ref?.current;
    if (!group) return;
    const measure = () => {
      const selected = group.querySelector<HTMLElement>('.mp-segment[data-checked]');
      if (!selected) {
        lastVisible.current = null;
        setBounds(null);
        return;
      }
      const { groupRect, scaleX, scaleY } = railMetrics(group);
      const itemRect = selected.getBoundingClientRect();
      if (!scaleX || !scaleY || !itemRect.width || !itemRect.height) {
        setBounds(null);
        return;
      }
      const next: Bounds = {
        left: (itemRect.left - groupRect.left) / scaleX + group.scrollLeft - group.clientLeft,
        top: (itemRect.top - groupRect.top) / scaleY + group.scrollTop - group.clientTop,
        width: itemRect.width / scaleX,
        height: itemRect.height / scaleY,
      };
      // Reveal the accepted item on deep links, keyboard changes and reflow.
      // Only move the track itself. A render must not undo a user's own scroll.
      const prior = lastVisible.current;
      const trackWidth = group.clientWidth;
      if (
        !prior ||
        selected !== prior.item ||
        prior.trackWidth !== trackWidth ||
        Math.abs(prior.left - next.left) > 0.5 ||
        Math.abs(prior.width - next.width) > 0.5
      ) {
        lastVisible.current = { item: selected, trackWidth, left: next.left, width: next.width };
        const left = next.left - group.scrollLeft;
        if (group.scrollWidth > trackWidth && (left < 4 || left + next.width > trackWidth - 4)) {
          group.scrollLeft = next.left - (trackWidth - next.width) / 2;
        }
      }
      setBounds((previous) =>
        previous &&
        (Object.keys(next) as (keyof Bounds)[]).every((key) => Math.abs(previous[key] - next[key]) < 0.01)
          ? previous
          : next,
      );
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(group);
    group.querySelectorAll<HTMLElement>('.mp-segment').forEach((item) => observer?.observe(item));
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref, value, items, size]);
  return bounds;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

type RailLimits = { left: number; right: number; topRoom: number; bottomRoom: number; radiusX: number };

// Keep the growing surface inside the real scrollable track, including RTL
// tracks whose content origin may be negative.
function useRailLimits(ref: RefObject<SVGSVGElement | null>, left: number, width: number, height: number) {
  const [limits, setLimits] = useState<RailLimits | null>(null);
  useClientLayoutEffect(() => {
    const group = ref.current?.closest<HTMLElement>('.mp-segments, .mp-tab-list');
    if (!group) return;
    const measure = () => {
      const { groupRect, style, scaleX, scaleY } = railMetrics(group);
      const items = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"], [role="tab"]'));
      const boxes = items
        .map((item) => item.getBoundingClientRect())
        .filter((box) => box.width && box.height);
      if (!scaleX || !scaleY || !boxes.length) return;
      const min = Math.min(
        ...boxes.map((box) => (box.left - groupRect.left) / scaleX + group.scrollLeft - group.clientLeft),
      );
      const max = Math.max(
        ...boxes.map((box) => (box.right - groupRect.left) / scaleX + group.scrollLeft - group.clientLeft),
      );
      const top = Math.min(
        ...boxes.map((box) => (box.top - groupRect.top) / scaleY + group.scrollTop - group.clientTop),
      );
      const bottom = Math.max(
        ...boxes.map((box) => (box.bottom - groupRect.top) / scaleY + group.scrollTop - group.clientTop),
      );
      const next = {
        left: min - (parseFloat(style.paddingLeft) || 0),
        right: max + (parseFloat(style.paddingRight) || 0),
        topRoom: Math.max(0, top),
        bottomRoom: Math.max(0, group.clientHeight - bottom),
        radiusX: railCornerRadius(group, boxes, style, scaleX),
      };
      setLimits((previous) =>
        previous &&
        (Object.keys(next) as (keyof RailLimits)[]).every((key) => Math.abs(previous[key] - next[key]) < 0.01)
          ? previous
          : next,
      );
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(group);
    group
      .querySelectorAll<HTMLElement>('[role="radio"], [role="tab"]')
      .forEach((item) => observer?.observe(item));
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref, left, width, height]);
  return limits;
}

/** A single, flat highlight. Foreground labels and hit targets never move. */
function SelectionSurface({ left, width, height, className }: Omit<Bounds, 'top'> & { className: string }) {
  const { superellipse } = useMotion();
  const ref = useRef<SVGSVGElement>(null);
  const frame = useSurfaceTravel(left, width, height);
  const limits = useRailLimits(ref, left, width, height);
  const railWidth = limits ? Math.max(1, limits.right - limits.left) : Infinity;
  const room = limits ? Math.min(limits.topRoom, limits.bottomRoom) : 0;
  const maxGrowth = Math.max(0, room - 1) * 2;
  const growHeight = Math.max(0, Math.min(frame.height - frame.baseHeight, maxGrowth));
  const drawHeight = frame.baseHeight + growHeight;
  const inset = Math.min(room - growHeight / 2, (railWidth - 1) / 2);
  const drawWidth = Math.min(frame.width, railWidth - 2 * inset);
  const center = frame.x + frame.width / 2;
  const drawLeft = limits
    ? clamp(center - drawWidth / 2, limits.left + inset, limits.right - drawWidth - inset)
    : center - drawWidth / 2;
  const path = selectionOutline(drawWidth, drawHeight, inset, superellipse, limits?.radiusX);

  return (
    <svg
      ref={ref}
      width={drawWidth}
      height={drawHeight}
      aria-hidden="true"
      focusable="false"
      data-slot="selection-surface"
      className={cn('mp-selection-surface', className)}
      data-moving={frame.phase === 'rest' ? 'false' : 'true'}
      data-phase={frame.phase}
      data-swell={frame.swell}
      data-head-left={frame.baseX}
      data-head-width={frame.baseWidth}
      data-body-left={drawLeft}
      data-body-width={drawWidth}
      data-body-height={drawHeight}
      data-velocity={frame.velocityX}
      style={{ transform: 'translate3d(' + drawLeft + 'px, ' + (frame.baseY - growHeight / 2) + 'px, 0)' }}
    >
      <path className="mp-selection-body" d={path} fill="var(--mp-panel)" />
    </svg>
  );
}

function RadioIndicator({
  checked,
  elementProps,
}: {
  checked: boolean;
  elementProps: ComponentPropsWithRef<'span'>;
}) {
  const progress = useSpring(checked ? 1 : 0);
  return (
    <span
      {...elementProps}
      style={{
        ...elementProps.style,
        transform: `scale(${Math.max(0, progress)})`,
        opacity: Math.max(0, Math.min(1, progress)),
      }}
    />
  );
}

/** One form value, displayed as labelled radio buttons or a segmented track. */
export const RadioGroup = forwardRef<HTMLDivElement, RadioGroupProps>(function RadioGroup(
  {
    label,
    items,
    value,
    defaultValue,
    onValueChange,
    name,
    form,
    disabled,
    readOnly,
    required,
    className,
    dir,
    segmented = false,
    size: requestedSize,
  },
  ref,
) {
  const size = useMorphicDensity(requestedSize);
  const { superellipse, reducedMotion } = useMotion();
  const labelId = useId();
  const { groupRef, actualValue, select } = useRadioState(value, defaultValue, onValueChange, form);
  useImperativeHandle(ref, () => groupRef.current!, [groupRef, dir]);
  const track = segmented ? groupRef : null;
  useTrackOutline(track, items, size);
  const bounds = useCheckedBounds(track, actualValue, items, size);
  const group = (
    <BaseRadioGroup
      ref={groupRef}
      aria-label={segmented ? label : undefined}
      aria-labelledby={segmented ? undefined : labelId}
      name={name}
      form={form}
      disabled={disabled}
      readOnly={readOnly}
      required={required}
      dir={dir}
      style={segmented ? cornerStyle(superellipse) : undefined}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
      value={actualValue}
      onValueChange={(next) => select(next as string)}
      data-slot={segmented ? 'segmented-control' : 'radio-group'}
      className={cn(
        segmented
          ? cn('mp-segments', selectionRailVariants({ size }), size === 'compact' && 'mp-segments--compact')
          : cn(
              'mp-radio-group mp-radio-group__items mp:flex mp:flex-wrap mp:gap-x-[0.8rem] mp:gap-y-0',
              size === 'compact' && 'mp-radio-group--compact',
            ),
        className,
      )}
    >
      {!segmented && (
        <FieldLabel id={labelId} className="mp-radio-group__label">
          {label}
        </FieldLabel>
      )}
      {/* The same keyed radio owns focus and its native input in either presentation. */}
      {items.map((item) => (
        <Radio.Root
          key={item.value}
          value={item.value}
          disabled={item.disabled}
          data-slot={segmented ? 'segmented-item' : 'radio'}
          className={
            segmented
              ? cn(selectionItemVariants({ presentation: 'segment', size }))
              : cn(
                  'mp-radio mp:inline-flex mp:items-center mp:gap-[0.2rem] mp:min-h-control mp:text-foreground mp:cursor-pointer mp:text-control mp:leading-label mp:font-control',
                  (disabled || item.disabled) && 'mp-control--disabled',
                )
          }
          render={(props, state) => (
            <span {...props}>
              {segmented ? (
                <>
                  {state.checked && !bounds && <span className="mp-segment-fill" aria-hidden="true" />}
                  <span
                    data-slot="selection-label"
                    className="mp-selection-label mp:inline-flex mp:items-center mp:justify-center mp:relative mp:gap-[7px] mp:whitespace-nowrap mp:z-1"
                  >
                    {item.label}
                  </span>
                </>
              ) : (
                <>
                  <span
                    data-slot="radio-control"
                    className="mp-radio__root mp:relative mp:box-border mp:inline-flex mp:flex-none mp:items-center mp:justify-center mp:w-control mp:h-control mp:p-0 mp:border-0 mp:bg-transparent mp:cursor-[inherit]"
                    aria-hidden="true"
                  >
                    <Radio.Indicator
                      keepMounted
                      data-slot="radio-indicator"
                      className="mp-radio__indicator"
                      render={(elementProps, indicator) => (
                        <RadioIndicator elementProps={elementProps} checked={indicator.checked} />
                      )}
                    />
                  </span>
                  <span className="mp-control__label">{item.label}</span>
                </>
              )}
            </span>
          )}
        />
      ))}
      {segmented && bounds && (
        <span className="mp-segments-indicator" style={{ top: bounds.top }} aria-hidden="true">
          <SelectionSurface
            left={bounds.left}
            width={bounds.width}
            height={bounds.height}
            className="mp-segments-trail"
          />
        </span>
      )}
    </BaseRadioGroup>
  );
  return dir ? <DirectionProvider direction={dir}>{group}</DirectionProvider> : group;
});

/** A segmented radio group that starts on the first enabled option by default. */
export function SegmentedControl({ items, defaultValue, ...props }: SegmentedControlProps) {
  return (
    <RadioGroup
      {...props}
      segmented
      items={items}
      defaultValue={defaultValue ?? items.find((item) => !item.disabled)?.value}
    />
  );
}

export interface GooeyTabsProps extends SelectionProps {
  items: readonly (Choice & { content: ReactNode; icon?: ReactNode })[];
  /** Retain drafts in hidden panels. usePageActivity reports false in an inactive panel. */
  keepMounted?: boolean;
  activateOnFocus?: boolean;
  /** Vertical tabs use up/down keys and keep the panel beside the list. */
  orientation?: 'horizontal' | 'vertical';
}

function VerticalTabSurface({ left, top, width, height }: Bounds) {
  const y = useSpring(top);
  const h = useSpring(height);
  return (
    <span
      className="mp-tabs-vertical-material"
      style={{ width, height: h, transform: `translate3d(${left}px, ${y}px, 0)` }}
    />
  );
}

/** Tabs for switching content. Use RadioGroup with segmented for changing a value. */
export function GooeyTabs({
  label,
  items,
  value,
  defaultValue,
  className,
  onValueChange,
  keepMounted = false,
  activateOnFocus = true,
  orientation = 'horizontal',
  dir,
}: GooeyTabsProps) {
  const { superellipse, reducedMotion } = useMotion();
  const listRef = useRef<HTMLDivElement>(null);
  useTrackOutline(orientation === 'horizontal' ? listRef : null, items);
  const control = (
    <Tabs.Root
      data-slot="tabs"
      className={cn(tabsVariants({ orientation }), className)}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
      dir={dir}
      orientation={orientation}
      style={cornerStyle(superellipse)}
      value={value}
      defaultValue={defaultValue ?? items.find((item) => !item.disabled)?.value ?? null}
      onValueChange={(next) => {
        if (typeof next === 'string') onValueChange?.(next);
      }}
    >
      <Tabs.List
        ref={listRef}
        aria-label={label}
        data-slot="tabs-list"
        className={cn(selectionRailVariants(), 'mp-tab-list mp:w-full mp:bg-accent')}
        activateOnFocus={activateOnFocus}
      >
        {items.map((item) => (
          <Tabs.Tab
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            data-slot="tabs-trigger"
            className={cn(selectionItemVariants({ presentation: 'tab' }))}
          >
            <span
              data-slot="selection-label"
              className="mp-selection-label mp:inline-flex mp:items-center mp:justify-center mp:relative mp:gap-[7px] mp:whitespace-nowrap mp:z-1"
            >
              {item.icon != null && (
                <span className="mp-tabs-icon" aria-hidden="true">
                  {item.icon}
                </span>
              )}
              {item.label}
            </span>
          </Tabs.Tab>
        ))}
        {orientation === 'vertical' ? (
          <Tabs.Indicator
            className="mp-tabs-vertical-indicator"
            render={(props, state) => (
              <span {...props}>
                {state.activeTabPosition && state.activeTabSize && state.activeTabSize.width > 0 && (
                  <VerticalTabSurface
                    left={state.activeTabPosition.left}
                    top={state.activeTabPosition.top}
                    width={state.activeTabSize.width}
                    height={state.activeTabSize.height}
                  />
                )}
              </span>
            )}
          />
        ) : (
          <Tabs.Indicator
            className="mp-tabs-indicator"
            render={(props, state) => (
              <span {...props}>
                {state.activeTabPosition && state.activeTabSize && state.activeTabSize.width > 0 && (
                  <SelectionSurface
                    left={state.activeTabPosition.left}
                    width={state.activeTabSize.width}
                    height={state.activeTabSize.height}
                    className="mp-tabs-trail"
                  />
                )}
              </span>
            )}
          />
        )}
      </Tabs.List>
      {items.map((item) => (
        <Tabs.Panel
          data-slot="tabs-panel"
          className="mp-tab-panel"
          key={item.value}
          value={item.value}
          keepMounted={keepMounted}
          render={(props, state) => (
            <ActivityProvider active={!state.hidden}>
              <div {...props} />
            </ActivityProvider>
          )}
        >
          {item.content}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
  return dir ? <DirectionProvider direction={dir}>{control}</DirectionProvider> : control;
}
