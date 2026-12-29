'use client';

import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils.js';

export interface SectionHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'children'> {
  /** A visible title, rendered at the heading level appropriate to the page. */
  title: ReactNode;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  description?: ReactNode;
  /** Supply any navigation semantics and accessible name with the content. */
  navigation?: ReactNode;
  context?: ReactNode;
  actions?: ReactNode;
}

/** A heading with optional surrounding context, navigation and actions. */
export function SectionHeader({
  title,
  headingLevel = 2,
  description,
  navigation,
  context,
  actions,
  className,
  ...props
}: SectionHeaderProps) {
  const Heading = `h${headingLevel}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  return (
    <header
      data-slot="section-header"
      {...props}
      className={cn(
        'mp-section-header mp:flex mp:min-w-0 mp:max-w-full mp:flex-wrap mp:items-start mp:justify-between mp:gap-x-[24px] mp:gap-y-[12px] mp:font-sans mp:text-foreground',
        className,
      )}
    >
      <div
        data-slot="section-header-leading"
        className="mp-section-header__leading mp:flex mp:min-w-0 mp:max-w-full mp:flex-[1_1_18rem] mp:flex-wrap mp:items-center mp:gap-x-[16px] mp:gap-y-[8px]"
      >
        <div
          data-slot="section-header-copy"
          className="mp-section-header__copy mp:min-w-0 mp:max-w-full mp:flex-[0_1_auto] mp:[overflow-wrap:anywhere]"
        >
          <Heading
            data-slot="section-header-title"
            className="mp-section-header__title mp:m-0 mp:font-heading mp:text-[1.3rem] mp:leading-[1.25] mp:font-bold"
          >
            {title}
          </Heading>
          {description != null && (
            <div
              data-slot="section-header-description"
              className="mp-section-header__description mp:mt-[6px] mp:text-[0.9375rem] mp:leading-[1.5] mp:text-muted-foreground"
            >
              {description}
            </div>
          )}
        </div>
        {navigation != null && (
          <div
            data-slot="section-header-navigation"
            className="mp-section-header__navigation mp:flex mp:min-w-0 mp:max-w-full mp:flex-wrap mp:items-center mp:gap-[8px] mp:[overflow-wrap:anywhere]"
          >
            {navigation}
          </div>
        )}
        {context != null && (
          <div
            data-slot="section-header-context"
            className="mp-section-header__context mp:flex mp:min-w-0 mp:max-w-full mp:flex-wrap mp:items-center mp:gap-[8px] mp:text-[0.875rem] mp:text-muted-foreground mp:[overflow-wrap:anywhere]"
          >
            {context}
          </div>
        )}
      </div>
      {actions != null && (
        <div
          data-slot="section-header-actions"
          className="mp-section-header__actions mp:flex mp:min-w-0 mp:max-w-full mp:flex-wrap mp:items-center mp:gap-[8px] mp:self-center mp:[overflow-wrap:anywhere]"
        >
          {actions}
        </div>
      )}
    </header>
  );
}
