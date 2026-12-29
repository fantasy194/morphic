'use client';

import * as React from 'react';
import { cornerStyle } from './corners.js';
import { feedbackKeyboard } from './feedback.js';
import { SharedElement, SharedLayout } from './layout.js';
import { useMotion } from './motion.js';
import { Tooltip } from './tooltip.js';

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
    <span className="mp-link__icon mp-feedback-material" aria-hidden="true">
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
      className={[
        'mp-link',
        `mp-link--${variant}`,
        'mp-feedback-target',
        (leading || trailing) && 'mp-link--with-icon',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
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
      className={[
        'mp-navigation',
        `mp-navigation--${orientation}`,
        compact && 'mp-navigation--compact',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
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
              className="mp-navigation__link"
              aria-current={item.value === value ? 'page' : undefined}
              onClick={(event) => onNavigate?.(item.value, event)}
            >
              <span
                className={
                  orientation === 'horizontal'
                    ? 'mp-navigation__label mp-feedback-material'
                    : 'mp-navigation__label'
                }
              >
                {hasIcon && (
                  <span className="mp-navigation__icon" aria-hidden="true">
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
