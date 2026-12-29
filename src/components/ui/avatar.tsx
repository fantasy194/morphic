'use client';

import * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '../../lib/utils.js';

const avatarImageVariants = cva(
  'mp-avatar__image mp:relative mp:grid mp:box-border mp:flex-none mp:place-items-center mp:overflow-hidden mp:rounded-full mp:border mp:border-border mp:bg-secondary mp:font-sans mp:font-semibold mp:text-foreground',
  {
    variants: {
      size: {
        sm: 'mp:h-[24px] mp:w-[24px] mp:text-[10px] mp:leading-none',
        md: 'mp:h-[36px] mp:w-[36px] mp:text-body mp:leading-none',
        lg: 'mp:h-[64px] mp:w-[64px] mp:text-[24px] mp:leading-none',
      },
    },
  },
);
const avatarAssetVariants = cva(
  'mp-avatar__asset mp:absolute mp:inset-0 mp:box-border mp:h-full mp:w-full mp:opacity-0',
  {
    variants: {
      fit: {
        contain: 'mp-avatar__asset--contain mp:object-contain mp:p-[12%]',
        cover: 'mp-avatar__asset--cover mp:object-cover',
      },
    },
  },
);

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
  size,
}: {
  name: string;
  src?: string;
  decorative: boolean;
  fit: 'contain' | 'cover';
  size: 'sm' | 'md' | 'lg';
}) {
  const [status, setStatus] = React.useState<'loading' | 'loaded' | 'error'>('loading');
  const initial = Array.from(name.trim())[0]?.toUpperCase() || '?';
  const loaded = !!src && status === 'loaded';
  return (
    <span
      data-slot="avatar-image"
      className={cn(avatarImageVariants({ size }))}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : name.trim() || '?'}
      aria-hidden={decorative ? true : undefined}
      data-state={!src ? 'fallback' : status}
    >
      {!loaded && <span aria-hidden="true">{initial}</span>}
      {src && status !== 'error' && (
        <img
          data-slot="avatar-asset"
          src={src}
          alt=""
          aria-hidden="true"
          className={cn(avatarAssetVariants({ fit }))}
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
    <span
      data-slot="avatar"
      {...props}
      className={cn(
        'mp-avatar',
        `mp-avatar--${size}`,
        'mp:inline-flex mp:min-w-0 mp:max-w-full mp:items-center mp:gap-2.5 mp:align-middle mp:text-foreground',
        className,
      )}
    >
      {/* Changing sources remounts the image state, so an old result cannot replace the new fallback. */}
      <AvatarImage key={src || ''} name={name} src={src} decorative={visibleLabel} fit={fit} size={size} />
      {(visibleLabel || secondary || trailing != null) && (
        <span data-slot="avatar-details" className="mp-avatar__details mp:block mp:min-w-0">
          {(visibleLabel || trailing != null) && (
            <span
              data-slot="avatar-primary"
              className="mp-avatar__primary mp:flex mp:min-w-0 mp:items-center mp:gap-1.5"
            >
              {visibleLabel && (
                <span
                  data-slot="avatar-label"
                  className="mp-avatar__label mp:block mp:min-w-0 mp:overflow-hidden mp:text-ellipsis mp:whitespace-nowrap mp:font-semibold"
                >
                  {label}
                </span>
              )}
              {trailing != null && (
                <span data-slot="avatar-trailing" className="mp-avatar__trailing mp:flex-none">
                  {trailing}
                </span>
              )}
            </span>
          )}
          {secondary && (
            <span
              data-slot="avatar-secondary"
              className="mp-avatar__secondary mp:mt-0.5 mp:block mp:min-w-0 mp:overflow-hidden mp:text-ellipsis mp:whitespace-nowrap mp:text-[0.875em] mp:text-muted-foreground"
            >
              {secondary}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
