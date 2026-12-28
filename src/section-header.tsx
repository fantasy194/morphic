'use client';

import type { HTMLAttributes, ReactNode } from 'react';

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
    <header {...props} className={['mp-section-header', className].filter(Boolean).join(' ')}>
      <div className="mp-section-header__leading">
        <div className="mp-section-header__copy">
          <Heading className="mp-section-header__title">{title}</Heading>
          {description != null && <div className="mp-section-header__description">{description}</div>}
        </div>
        {navigation != null && <div className="mp-section-header__navigation">{navigation}</div>}
        {context != null && <div className="mp-section-header__context">{context}</div>}
      </div>
      {actions != null && <div className="mp-section-header__actions">{actions}</div>}
    </header>
  );
}
