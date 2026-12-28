'use client';

import * as React from 'react';

export interface AvatarProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** Identity used for the image's accessible name and the fallback initial. */
  name: string;
  /** An image supplied by the caller. No image is looked up automatically. */
  src?: string;
  /** Optional visible primary and secondary text. */
  label?: string;
  secondary?: string;
  /** Adjacent content, such as a status or independent action. */
  trailing?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
  fit?: 'contain' | 'cover';
}

function AvatarImage({
  name,
  src,
  decorative,
  fit,
}: {
  name: string;
  src?: string;
  decorative: boolean;
  fit: 'contain' | 'cover';
}) {
  const [status, setStatus] = React.useState<'loading' | 'loaded' | 'error'>('loading');
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '?';
  const loaded = !!src && status === 'loaded';
  return (
    <span
      className="mp-avatar__image"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : name.trim() || '?'}
      aria-hidden={decorative ? true : undefined}
      data-state={!src ? 'fallback' : status}
    >
      {!loaded && <span aria-hidden="true">{initial}</span>}
      {src && status !== 'error' && (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className={`mp-avatar__asset mp-avatar__asset--${fit}`}
          onLoad={() => setStatus('loaded')}
          onError={() => setStatus('error')}
        />
      )}
    </span>
  );
}

/** Show a caller-provided identity image, or its initial while unavailable. */
export function Avatar({
  name,
  src,
  label,
  secondary,
  trailing,
  size = 'md',
  fit = 'contain',
  className,
  ...props
}: AvatarProps) {
  const visibleLabel = Boolean(label?.trim());
  return (
    <span {...props} className={['mp-avatar', `mp-avatar--${size}`, className].filter(Boolean).join(' ')}>
      {/* Changing sources remounts the image state, so an old result cannot replace the new fallback. */}
      <AvatarImage key={src || ''} name={name} src={src} decorative={visibleLabel} fit={fit} />
      {(visibleLabel || secondary || trailing != null) && (
        <span className="mp-avatar__details">
          {(visibleLabel || trailing != null) && (
            <span className="mp-avatar__primary">
              {visibleLabel && <span className="mp-avatar__label">{label}</span>}
              {trailing != null && <span className="mp-avatar__trailing">{trailing}</span>}
            </span>
          )}
          {secondary && <span className="mp-avatar__secondary">{secondary}</span>}
        </span>
      )}
    </span>
  );
}
