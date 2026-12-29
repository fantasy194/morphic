'use client';

import * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { feedbackKeyboard } from '../../motion/feedback.js';
import { SharedElement, SharedLayout } from '../../motion/layout.js';
import { useMotion } from '../../motion/provider.js';
import { Tooltip } from './tooltip.js';

const linkVariants = cva('mp-link mp-feedback-target mp:relative mp:isolate mp:[font-family:inherit]', {
  variants: {
    variant: {
      text: 'mp-link--text mp:text-brand mp:underline mp:decoration-[1px] mp:underline-offset-[0.22em]',
      plain: 'mp-link--plain mp:text-inherit mp:no-underline',
    },
    withIcon: { true: 'mp-link--with-icon mp:inline-flex mp:items-center mp:gap-[0.4em]', false: '' },
  },
  defaultVariants: { variant: 'text', withIcon: false },
});

const navigationVariants = cva('mp-navigation mp:flex mp:min-w-0 mp:font-control', {
  variants: {
    orientation: {
      horizontal: 'mp-navigation--horizontal mp:flex-row mp:flex-wrap mp:items-stretch mp:gap-x-6 mp:gap-y-1',
      vertical: 'mp-navigation--vertical mp:flex-col mp:items-stretch mp:gap-[2px]',
    },
    compact: { true: 'mp-navigation--compact', false: '' },
  },
  defaultVariants: { orientation: 'horizontal', compact: false },
});

export interface LinkProps extends React.ComponentPropsWithoutRef<'a'> {
  /** Text links carry an underline. Plain links inherit the surrounding color. */
  variant?: 'text' | 'plain';
  /** A decorative leading glyph, for example the chevron on a back link. */
  startIcon?: React.ReactNode;
  /** A decorative trailing glyph. Hover and press feedback stay with this glyph even in a wide link. */
  endIcon?: React.ReactNode;
}

function linkIcon(icon: React.ReactNode) {
  if (icon == null || typeof icon === 'boolean') return null;
  return (
    <span
      data-slot="link-icon"
      className="mp-link__icon mp-feedback-material mp:relative mp:isolate mp:flex-none mp:inline-grid mp:place-items-center mp:w-[1.8em] mp:h-[1.8em]"
      aria-hidden="true"
    >
      {icon}
    </span>
  );
}

/** A native anchor with a stable hit target and feedback in its material. */
export const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  {
    variant = 'text',
    startIcon,
    endIcon,
    children,
    className,
    style,
    onKeyDownCapture,
    onKeyUpCapture,
    onBlurCapture,
    ...props
  },
  ref,
) {
  const { reducedMotion, superellipse } = useMotion();
  const leading = linkIcon(startIcon);
  const trailing = linkIcon(endIcon);
  return (
    <a
      {...props}
      ref={ref}
      data-slot={(props as { 'data-slot'?: string })['data-slot'] ?? 'link'}
      className={cn(linkVariants({ variant, withIcon: Boolean(leading || trailing) }), className)}
      style={{ ...cornerStyle(superellipse), ...style }}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      onKeyDownCapture={(event) => {
        onKeyDownCapture?.(event);
        feedbackKeyboard.onKeyDownCapture(event);
      }}
      onKeyUpCapture={(event) => {
        onKeyUpCapture?.(event);
        feedbackKeyboard.onKeyUpCapture(event);
      }}
      onBlurCapture={(event) => {
        onBlurCapture?.(event);
        feedbackKeyboard.onBlurCapture(event);
      }}
    >
      {leading}
      {children}
      {trailing}
    </a>
  );
});

export interface NavigationItem {
  /** Stable and unique within this navigation. */
  value: string;
  href: string;
  /** Use noninteractive content so the native link remains the target. */
  label: React.ReactNode;
  /** Decorative glyph displayed before the label. */
  icon?: React.ReactNode;
}

export interface NavigationProps extends Omit<
  React.ComponentPropsWithoutRef<'nav'>,
  'children' | 'onNavigate'
> {
  label: string;
  items: readonly NavigationItem[];
  /** The current value is supplied by the host and is never inferred from a URL. */
  value?: string;
  orientation?: 'horizontal' | 'vertical';
  /** Hide labels visually when an item has an icon, while retaining its accessible name. */
  compact?: boolean;
  onNavigate?: (value: string, event: React.MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Native links with one shared indicator. Activating a link keeps normal
 * browser navigation unless the host prevents the click's default action.
 */
export const Navigation = React.forwardRef<HTMLElement, NavigationProps>(function Navigation(
  {
    label,
    items,
    value,
    orientation = 'horizontal',
    compact = false,
    onNavigate,
    className,
    style,
    ...props
  },
  ref,
) {
  const { superellipse, reducedMotion } = useMotion();
  return (
    <nav
      {...props}
      ref={ref}
      aria-label={label}
      data-slot={(props as { 'data-slot'?: string })['data-slot'] ?? 'navigation'}
      className={cn(navigationVariants({ orientation, compact }), className)}
      style={{ ...cornerStyle(superellipse), ...style }}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
    >
      <SharedLayout>
        {items.map((item) => {
          const hasIcon = item.icon != null && typeof item.icon !== 'boolean';
          const link = (
            <Link
              key={item.value}
              href={item.href}
              variant="plain"
              data-slot="navigation-link"
              className="mp-navigation__link mp:box-border mp:inline-flex mp:items-center mp:min-w-0 mp:min-h-[40px] mp:text-muted-foreground mp:text-[0.875rem] mp:font-[600] mp:leading-[1.35]"
              aria-current={item.value === value ? 'page' : undefined}
              onClick={(event) => onNavigate?.(item.value, event)}
            >
              <span
                data-slot="navigation-label"
                className={cn(
                  'mp-navigation__label mp:relative mp:z-[1] mp:inline-flex mp:items-center mp:gap-2',
                  orientation === 'horizontal' && 'mp-feedback-material',
                )}
              >
                {hasIcon && (
                  <span
                    data-slot="navigation-icon"
                    className="mp-navigation__icon mp:inline-grid mp:place-items-center mp:flex-none mp:w-[20px] mp:h-[20px]"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                )}
                <span className={compact && hasIcon ? 'mp-navigation__visually-hidden' : undefined}>
                  {item.label}
                </span>
              </span>
              {item.value === value && (
                <SharedElement
                  layoutId="mp-navigation-indicator"
                  className="mp-navigation__indicator"
                  aria-hidden="true"
                />
              )}
            </Link>
          );
          // A responsive mode switch must not replace a focused link.
          return hasIcon && typeof item.label === 'string' ? (
            <Tooltip
              key={item.value}
              content={compact ? item.label : undefined}
              side={orientation === 'vertical' ? 'right' : 'bottom'}
            >
              {link}
            </Tooltip>
          ) : (
            link
          );
        })}
      </SharedLayout>
    </nav>
  );
});
