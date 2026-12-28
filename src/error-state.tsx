'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './controls.js';
import { cornerStyle } from './corners.js';
import { useMotion } from './motion.js';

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
  size = 'default',
  className,
}: ErrorStateProps) {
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
      className={['mp-error-state', className].filter(Boolean).join(' ')}
      data-size={size}
      style={cornerStyle(superellipse)}
    >
      <span className="mp-error-state__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v6m0 3.5v.1" />
        </svg>
      </span>
      <div className="mp-error-state__copy" role="alert">
        {heading != null && <div className="mp-error-state__title">{heading}</div>}
        {message != null && <div className="mp-error-state__message">{message}</div>}
      </div>
      {onRetry && (
        <Button
          size="compact"
          variant="secondary"
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={requestRetry}
        >
          {busy ? working : action}
        </Button>
      )}
      <span className="mp-error-state__status" role="status">
        {busy ? working : ''}
      </span>
    </div>
  );
}
