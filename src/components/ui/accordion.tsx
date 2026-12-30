'use client';

import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { feedbackKeyboard } from '../../motion/feedback.js';
import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import { stepSpring } from '../../core/index.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { Icon } from '../../primitives/icon.js';
import { MaterialOutline } from '../../primitives/material-outline.js';

export interface AccordionItem {
  value: string;
  title: React.ReactNode;
  content: React.ReactNode;
  disabled?: boolean;
}

export interface AccordionProps {
  items: AccordionItem[];
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  className?: string;
  /** Heading level for each disclosure trigger. Defaults to 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
}

function AccordionChevron({ open }: { open: boolean }) {
  const angle = useSpring(open ? 180 : 0, { precision: 0.1 });
  return (
    <Icon
      name="chevron-down"
      className="mp-accordion__chevron"
      size={16}
      style={{ transform: `rotate(${angle}deg)` }}
    />
  );
}

// The panel owns its natural height and mount lifecycle in Base UI. Sample the
// same spring into CSS so there is no React render per frame of layout. Stop
// at the first crossing to avoid making the document taller than the content.
function panelTiming(stiffness: number, damping: number) {
  const positions = [0];
  const start = { value: 0, velocity: 0 };
  for (let i = 1; i <= 48; i++) {
    const { value } = stepSpring(start, 1, i * 0.016, { stiffness, damping });
    positions.push(value);
    if (value >= 0.999) break;
  }
  const last = positions[positions.length - 1];
  if (!(last > 0)) return undefined;
  const stops = positions.map((value) => Number((value / last).toFixed(4)));
  return {
    '--mp-panel-time': `${(positions.length - 1) * 16}ms`,
    '--mp-panel-curve': `linear(${stops.join(',')})`,
  } as React.CSSProperties;
}

/** A list of independent disclosure panels. */
export const Accordion = React.forwardRef<HTMLDivElement, AccordionProps>(function Accordion(
  { items, className, onValueChange, headingLevel = 3, ...props },
  ref,
) {
  const { reducedMotion, stiffness, damping, superellipse } = useMotion();
  const timing = React.useMemo(
    () => (reducedMotion ? undefined : panelTiming(stiffness, damping)),
    [reducedMotion, stiffness, damping],
  );
  const Heading = `h${headingLevel}` as 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  return (
    <BaseAccordion.Root
      {...props}
      ref={ref}
      data-slot="accordion"
      className={cn(
        'mp-accordion mp:text-foreground mp:border mp:border-solid mp:border-border mp:font-control',
        className,
      )}
      style={{ ...cornerStyle(superellipse), ...timing }}
      onValueChange={(value) => onValueChange?.(value as string[])}
      data-mp-reduced={reducedMotion ? '' : undefined}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
    >
      <MaterialOutline border radius={14} exponent={superellipse} />
      {items.map((item) => (
        <BaseAccordion.Item
          key={item.value}
          value={item.value}
          disabled={item.disabled}
          data-slot="accordion-item"
          className="mp-accordion__item"
        >
          <BaseAccordion.Header
            data-slot="accordion-heading"
            className="mp-accordion__heading mp:m-0 mp:[font:inherit]"
            render={<Heading />}
          >
            <BaseAccordion.Trigger
              data-slot="accordion-trigger"
              className="mp-accordion__trigger mp:relative mp:box-border mp:flex mp:items-center mp:justify-between mp:gap-4 mp:w-full mp:min-h-[52px] mp:px-4 mp:py-[0.8rem] mp:border-0 mp:text-inherit mp:bg-transparent mp:cursor-pointer mp:[font-family:inherit] mp:[line-height:inherit] mp:text-control mp:font-emphasis mp:text-start"
              render={(elementProps, state) => (
                <button {...elementProps}>
                  <span>{item.title}</span>
                  <AccordionChevron open={state.open} />
                </button>
              )}
            />
          </BaseAccordion.Header>
          <BaseAccordion.Panel data-slot="accordion-panel" className="mp-accordion__panel mp:overflow-hidden">
            <div
              data-slot="accordion-content"
              className="mp-accordion__content mp:px-4 mp:pb-4 mp:pt-0 mp:text-muted-foreground mp:text-copy mp:leading-[1.55]"
            >
              {item.content}
            </div>
          </BaseAccordion.Panel>
        </BaseAccordion.Item>
      ))}
    </BaseAccordion.Root>
  );
});
