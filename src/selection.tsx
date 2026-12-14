'use client';

import { useId, type ReactNode } from 'react';
import { Radio } from '@base-ui/react/radio';
import { RadioGroup } from '@base-ui/react/radio-group';
import { Tabs } from '@base-ui/react/tabs';
import { SharedElement, SharedLayout } from './layout.js';
import { useMotion, useSpring } from './motion.js';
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
}

export interface SegmentedControlProps extends SelectionProps {
  items: readonly Choice[];
  name?: string;
  form?: string;
  disabled?: boolean;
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
}: SegmentedControlProps) {
  const initial = defaultValue ?? items.find((item) => !item.disabled)?.value;
  const { groupRef, actualValue, select } = useRadioState(value, initial, onValueChange, form);
  return (
    <SharedLayout>
      <RadioGroup
        ref={groupRef}
        aria-label={label}
        name={name}
        form={form}
        disabled={disabled}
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
                {state.checked && (
                  <SharedElement layoutId="selection" className="mp-segment-fill" aria-hidden />
                )}
                <span className="mp-selection-label">{item.label}</span>
              </span>
            )}
          />
        ))}
      </RadioGroup>
    </SharedLayout>
  );
}

export interface GooeyTabsProps extends SelectionProps {
  items: readonly (Choice & { content: ReactNode })[];
  /** Keep inactive panels in the DOM, for example to retain a form draft. */
  keepMounted?: boolean;
  activateOnFocus?: boolean;
}

function Trail({ left, width, height }: { left: number; width: number; height: number }) {
  const { stiffness, damping } = useMotion();
  const id = 'mp-tabs-' + useId().replace(/[^\w-]/g, '');
  const lead = useSpring(left);
  const size = Math.max(1, useSpring(width));
  const tail = useSpring(left, { stiffness: stiffness * 0.48, damping: damping * 1.12 });
  const distance = Math.min(Math.abs(lead - tail), size * 0.8);
  const offset = lead > tail ? distance : 0;
  // The moving paint is bounded by the pill and its trail, never the text.
  return (
    <svg
      width={size + distance}
      height={height}
      aria-hidden="true"
      className="mp-tabs-trail"
      style={{ transform: `translate3d(${lead - offset}px,0,0)` }}
    >
      <defs>
        <filter id={id} x="-20%" y="-40%" width="140%" height="180%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="3" />
          <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -11" />
        </filter>
      </defs>
      <g fill="var(--mp-panel)" filter={distance > 0.5 ? `url(#${id})` : undefined}>
        <rect x={offset} width={size} height={height} rx={height / 2} />
        {distance > 0.5 && (
          <rect x={distance - offset} y={height * 0.12} width={size} height={height * 0.76} rx={height / 2} />
        )}
      </g>
    </svg>
  );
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
}: GooeyTabsProps) {
  return (
    <Tabs.Root
      className={`mp-tabs ${className ?? ''}`.trim()}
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
                <Trail
                  left={state.activeTabPosition.left}
                  width={state.activeTabSize.width}
                  height={state.activeTabSize.height}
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
}
