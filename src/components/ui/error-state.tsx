'use client';

import { useMorphicDensity } from '../../primitives/density.js';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cva } from 'class-variance-authority';
import { Button } from './button.js';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { MaterialOutline } from '../../primitives/material-outline.js';
import { Icon } from '../../primitives/icon.js';
import { cn } from '../../lib/utils.js';
import { useMotion } from '../../motion/provider.js';
import { TextTransition } from './text-transition.js';

const errorStateVariants = cva(
  'mp-error-state mp:box-border mp:flex mp:min-h-[168px] mp:min-w-0 mp:w-full mp:flex-col mp:items-center mp:justify-center mp:gap-3 mp:border mp:border-border mp:bg-card mp:p-6 mp:text-center mp:font-sans mp:text-copy mp:leading-copy mp:text-foreground',
  {
    variants: {
      size: { default: '', compact: 'mp:min-h-0 mp:gap-2 mp:border-0 mp:bg-transparent mp:p-0' },
    },
  },
);

export interface ErrorStateProps {
  /** Omit for a localized default. Pass null to omit the heading. */
  title?: ReactNode;
  message?: ReactNode;
  /** The host owns the result and may return a promise to prevent repeated requests. */
  onRetry?: () => void | Promise<unknown>;
  /** External work can keep the retry action disabled. */
  retrying?: boolean;
  retryLabel?: string;
  retryingLabel?: string;
  language?: 'en' | 'zh';
  size?: 'default' | 'compact';
  className?: string;
}

/** A regional error with an optional retry. Only the owner can clear the error. */
export function ErrorState({
  title,
  message,
  onRetry,
  retrying = false,
  retryLabel,
  retryingLabel,
  language = 'en',
  size: requestedSize,
  className,
}: ErrorStateProps) {
  const size = useMorphicDensity(requestedSize);
  const { superellipse } = useMotion();
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const zh = language === 'zh';
  const heading = title === undefined ? (zh ? '无法加载' : 'Unable to load') : title;
  const action = retryLabel ?? (zh ? '重试' : 'Retry');
  const working = retryingLabel ?? (zh ? '正在重试…' : 'Retrying…');
  const busy = retrying || pending;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function requestRetry() {
    if (!onRetry || retrying || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    const finish = () => {
      inFlight.current = false;
      if (mounted.current) setPending(false);
    };
    try {
      // A rejected attempt leaves the supplied error in place. The owner may
      // replace its message or remove this component when it accepts a result.
      Promise.resolve(onRetry()).then(finish, finish);
    } catch {
      finish();
    }
  }

  return (
    <div
      className={cn(errorStateVariants({ size }), className)}
      data-size={size}
      data-slot="error-state"
      style={cornerStyle(superellipse)}
    >
      {size !== 'compact' && <MaterialOutline border radius={18} exponent={superellipse} />}
      <span data-slot="error-state-icon" className="mp-error-state__icon" aria-hidden="true">
        <Icon name="circle-alert" size={20} strokeWidth={1.8} />
      </span>
      <div
        data-slot="error-state-copy"
        className="mp-error-state__copy mp:grid mp:min-w-0 mp:max-w-[42ch] mp:gap-1 mp:wrap-anywhere"
        role="alert"
      >
        {heading != null && (
          <div
            data-slot="error-state-title"
            className="mp-error-state__title mp:font-[680] mp:text-foreground"
          >
            {heading}
          </div>
        )}
        {message != null && (
          <div data-slot="error-state-message" className="mp-error-state__message mp:text-muted-foreground">
            {message}
          </div>
        )}
      </div>
      {onRetry && (
        <Button
          data-slot="error-state-retry"
          size="compact"
          variant="secondary"
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={requestRetry}
        >
          <TextTransition>{busy ? working : action}</TextTransition>
        </Button>
      )}
      <span data-slot="error-state-status" className="mp-error-state__status" role="status">
        {busy ? working : ''}
      </span>
    </div>
  );
}
