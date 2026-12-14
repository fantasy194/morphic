'use client';

import { useEffect, useLayoutEffect, useState, type ReactNode, type RefObject } from 'react';
import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { Tabs } from '@base-ui/react/tabs';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { useMotion, useSpring } from './motion.js';
import { JointPaint } from './joint-paint.js';
import { useRadioState } from './form-state.js';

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

export interface SegmentedControlProps extends SelectionProps {
  items: readonly Choice[];
  name?: string;
  form?: string;
  disabled?: boolean;
}

type Bounds = { left: number; top: number; width: number; height: number };
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// Measure the actual checked radio. Base UI remains responsible for the
// semantic selection, focus, disabled state, and native form input.
function useCheckedBounds(
  ref: RefObject<HTMLDivElement | null>,
  value: string | null,
  items: readonly Choice[],
) {
  const [bounds, setBounds] = useState<Bounds | null>(null);
  useClientLayoutEffect(() => {
    const group = ref.current;
    if (!group) return;
    const measure = () => {
      const selected = group.querySelector<HTMLElement>('.mp-segment[data-checked]');
      if (!selected) {
        setBounds(null);
        return;
      }
      const groupRect = group.getBoundingClientRect();
      const itemRect = selected.getBoundingClientRect();
      const scaleX = group.offsetWidth ? groupRect.width / group.offsetWidth : 1;
      const scaleY = group.offsetHeight ? groupRect.height / group.offsetHeight : 1;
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
  }, [ref, value, items]);
  return bounds;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const smooth = (value: number) => {
  const n = clamp(value, 0, 1);
  return n * n * (3 - 2 * n);
};

/**
 * Both selections share this surface. Two retargetable springs carry its ends
 * at different speeds. Only the concave waist is softened, never the labels.
 */
function SelectionSurface({ left, width, height, className }: Omit<Bounds, 'top'> & { className: string }) {
  const { stiffness, damping, fusionBlur } = useMotion();
  const headLeft = useSpring(left, { stiffness: stiffness * 1.08, damping });
  const headRight = useSpring(left + width, { stiffness: stiffness * 1.08, damping });
  const tailLeft = useSpring(left, { stiffness: stiffness * 0.42, damping: damping * 1.08 });
  const tailRight = useSpring(left + width, { stiffness: stiffness * 0.42, damping: damping * 1.08 });
  const headWidth = Math.max(1, headRight - headLeft);
  const tailWidth = Math.max(1, tailRight - tailLeft);
  const headCenter = headLeft + headWidth / 2;
  const tailCenter = tailLeft + tailWidth / 2;
  const travel = Math.abs(headCenter - tailCenter);
  const moving = travel > 0.12 || Math.abs(headWidth - tailWidth) > 0.12;
  const blur = clamp(fusionBlur, 0, 10);
  const buffer = Math.ceil(blur * 3 + 2);
  const minX = Math.min(headLeft, tailLeft);
  const maxX = Math.max(headLeft + headWidth, tailLeft + tailWidth);
  const surfaceWidth = Math.max(1, maxX - minX);
  const svgWidth = surfaceWidth;
  const svgHeight = height;
  const start = 0;
  const end = surfaceWidth;
  const radiusX = Math.min(height / 2, surfaceWidth / 2);
  const radiusY = height / 2;
  const firstCenter = clamp(Math.min(headCenter, tailCenter) - minX, start + radiusX, end - radiusX);
  const lastCenter = clamp(Math.max(headCenter, tailCenter) - minX, firstCenter, end - radiusX);
  const middle = (firstCenter + lastCenter) / 2;
  const halfGap = (lastCenter - firstCenter) / 2;
  const neck = height * 0.21 * smooth(travel / Math.max(1, height * 1.3));
  const top = 0;
  const bottom = height;
  const path = [
    `M ${start + radiusX} ${top}`,
    `L ${firstCenter} ${top}`,
    `C ${firstCenter + halfGap * 0.6} ${top}, ${middle - halfGap * 0.55} ${top + neck}, ${middle} ${top + neck}`,
    `C ${middle + halfGap * 0.55} ${top + neck}, ${lastCenter - halfGap * 0.6} ${top}, ${lastCenter} ${top}`,
    `L ${end - radiusX} ${top}`,
    `A ${radiusX} ${radiusY} 0 0 1 ${end - radiusX} ${bottom}`,
    `L ${lastCenter} ${bottom}`,
    `C ${lastCenter - halfGap * 0.6} ${bottom}, ${middle + halfGap * 0.55} ${bottom - neck}, ${middle} ${bottom - neck}`,
    `C ${middle - halfGap * 0.55} ${bottom - neck}, ${firstCenter + halfGap * 0.6} ${bottom}, ${firstCenter} ${bottom}`,
    `L ${start + radiusX} ${bottom}`,
    `A ${radiusX} ${radiusY} 0 0 1 ${start + radiusX} ${top} Z`,
  ].join(' ');
  const softness = blur > 0 ? smooth(travel / Math.max(1, height * 0.75)) : 0;
  const seamHalf = Math.max(height * 0.32, Math.min(height * 0.9, travel * 0.36));

  return (
    <svg
      width={svgWidth}
      height={svgHeight}
      aria-hidden="true"
      focusable="false"
      className={`mp-selection-surface ${className}`}
      data-moving={moving ? 'true' : 'false'}
      data-head-left={headLeft}
      data-tail-left={tailLeft}
      data-head-width={headWidth}
      data-tail-width={tailWidth}
      data-seam-softness={softness}
      style={{ transform: `translate3d(${minX}px, 0, 0)` }}
    >
      <JointPaint
        x={middle}
        y={height / 2}
        ux={1}
        uy={0}
        span={seamHalf}
        sigma={softness * blur}
        bounds={{ x: -buffer, y: -buffer, width: svgWidth + buffer * 2, height: svgHeight + buffer * 2 }}
      >
        <path className="mp-selection-body" d={path} fill="var(--mp-panel)" />
      </JointPaint>
    </svg>
  );
}

export function SegmentedControl({
  label,
  items,
  value,
  defaultValue,
  onValueChange,
  name,
  form,
  disabled,
  className,
  dir,
}: SegmentedControlProps) {
  const initial = defaultValue ?? items.find((item) => !item.disabled)?.value;
  const { groupRef, actualValue, select } = useRadioState(value, initial, onValueChange, form);
  const bounds = useCheckedBounds(groupRef, actualValue, items);
  const control = (
    <RadioGroup
      ref={groupRef}
      aria-label={label}
      name={name}
      form={form}
      disabled={disabled}
      dir={dir}
      value={actualValue}
      onValueChange={(next) => select(next as string)}
      className={`mp-segments ${className ?? ''}`.trim()}
    >
      {items.map((item) => (
        <Radio.Root
          key={item.value}
          value={item.value}
          disabled={item.disabled}
          className="mp-segment"
          render={(props, state) => (
            <span {...props}>
              {state.checked && !bounds && <span className="mp-segment-fill" aria-hidden="true" />}
              <span className="mp-selection-label">{item.label}</span>
            </span>
          )}
        />
      ))}
      {bounds && (
        <span className="mp-segments-indicator" style={{ top: bounds.top }} aria-hidden="true">
          <SelectionSurface
            left={bounds.left}
            width={bounds.width}
            height={bounds.height}
            className="mp-segments-trail"
          />
        </span>
      )}
    </RadioGroup>
  );
  return dir ? <DirectionProvider direction={dir}>{control}</DirectionProvider> : control;
}

export interface GooeyTabsProps extends SelectionProps {
  items: readonly (Choice & { content: ReactNode })[];
  /** Keep inactive panels in the DOM, for example to retain a form draft. */
  keepMounted?: boolean;
  activateOnFocus?: boolean;
}

/** Tabs for switching content. Use SegmentedControl for changing a value. */
export function GooeyTabs({
  label,
  items,
  value,
  defaultValue,
  className,
  onValueChange,
  keepMounted = false,
  activateOnFocus = true,
  dir,
}: GooeyTabsProps) {
  const control = (
    <Tabs.Root
      className={`mp-tabs ${className ?? ''}`.trim()}
      dir={dir}
      value={value}
      defaultValue={defaultValue ?? items.find((item) => !item.disabled)?.value ?? null}
      onValueChange={(next) => {
        if (typeof next === 'string') onValueChange?.(next);
      }}
    >
      <Tabs.List aria-label={label} className="mp-tab-list" activateOnFocus={activateOnFocus}>
        {items.map((item) => (
          <Tabs.Tab key={item.value} value={item.value} disabled={item.disabled} className="mp-tab">
            <span className="mp-selection-label">{item.label}</span>
          </Tabs.Tab>
        ))}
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
      </Tabs.List>
      {items.map((item) => (
        <Tabs.Panel className="mp-tab-panel" key={item.value} value={item.value} keepMounted={keepMounted}>
          {item.content}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
  return dir ? <DirectionProvider direction={dir}>{control}</DirectionProvider> : control;
}
