'use client';

import * as React from 'react';
import { assertTableIds } from './table-model.js';
import { feedbackKeyboard } from './feedback.js';
import { cornerStyle } from './corners.js';
import { SharedElement, SharedLayout } from './layout.js';
import { useMotion, useSpringEffect } from './motion.js';
import { RollingNumber } from './rolling-number.js';
import { Menu as MorphicMenu } from './menu.js';

type Language = 'en' | 'zh';
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface MorphicPaginationProps {
  /** Page numbers start at one. A pageCount of zero represents no pages. */
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  language?: Language;
  disabled?: boolean;
  className?: string;
}

/** Keep the first, current and last page visible even in compact table footers. */
function pageWindow(page: number, count: number): (number | 'gap-start' | 'gap-end')[] {
  if (count <= 5) return Array.from({ length: count }, (_, index) => index + 1);
  if (page <= 3) return [1, 2, 3, 'gap-end', count];
  if (page >= count - 2) return [1, 'gap-start', count - 2, count - 1, count];
  return [1, 'gap-start', page, 'gap-end', count];
}

function PageChevron({ next }: { next?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d={next ? 'M6 3.5 10.5 8 6 12.5' : 'M10 3.5 5.5 8 10 12.5'} />
    </svg>
  );
}

/** A compact page selector. Only the accepted page owns the moving highlight. */
export function MorphicPagination({
  page,
  pageCount,
  onPageChange,
  language = 'en',
  disabled = false,
  className,
}: MorphicPaginationProps) {
  const { superellipse, reducedMotion } = useMotion();
  const count = Number.isFinite(pageCount) ? Math.max(0, Math.floor(pageCount)) : 0;
  const current = Number.isInteger(page) && page >= 1 && page <= count ? page : 0;
  const chinese = language === 'zh';
  const pageText = (number: number) => (chinese ? `第 ${number} 页` : `Page ${number}`);
  return (
    <nav
      {...feedbackKeyboard}
      aria-label={chinese ? '分页' : 'Pagination'}
      className={['mp-data-pagination', className].filter(Boolean).join(' ')}
      style={cornerStyle(superellipse)}
      data-mp-reduced-motion={reducedMotion || undefined}
    >
      <SharedLayout>
        <button
          type="button"
          className="mp-data-page mp-data-page-arrow"
          aria-label={chinese ? '上一页' : 'Previous page'}
          disabled={disabled || current <= 1}
          onClick={() => onPageChange(current - 1)}
        >
          <PageChevron />
        </button>
        {count > 0 &&
          pageWindow(current || 1, count).map((item) =>
            typeof item === 'number' ? (
              <button
                key={item}
                type="button"
                className="mp-data-page"
                aria-label={pageText(item)}
                aria-current={item === current ? 'page' : undefined}
                disabled={disabled}
                onClick={() => {
                  if (item !== current) onPageChange(item);
                }}
              >
                {item === current && (
                  <SharedElement
                    layoutId="morphic-pagination-indicator"
                    className="mp-data-page-indicator"
                    aria-hidden="true"
                  >
                    <span className="mp-data-page-ink" />
                  </SharedElement>
                )}
                <span className="mp-data-page-label">{item}</span>
              </button>
            ) : (
              <span key={item} aria-hidden="true" className="mp-data-page-gap">
                …
              </span>
            ),
          )}
        <button
          type="button"
          className="mp-data-page mp-data-page-arrow"
          aria-label={chinese ? '下一页' : 'Next page'}
          disabled={disabled || current === 0 || current >= count}
          onClick={() => onPageChange(current + 1)}
        >
          <PageChevron next />
        </button>
      </SharedLayout>
    </nav>
  );
}

export interface MorphicProgressProps {
  /** Accessible name of the progress value. */
  label: string;
  /** Percentage, clamped to 0–100. A non-finite value is indeterminate. */
  value: number;
  status?: 'normal' | 'complete' | 'blocked' | 'paused';
  /** Optional host-provided status text, announced alongside the percentage. */
  statusLabel?: string;
  className?: string;
}

/** Readable numeric progress and a spring-driven bar, with no idle animation loop. */
export function MorphicProgress({
  label,
  value,
  status = 'normal',
  statusLabel,
  className,
}: MorphicProgressProps) {
  const { reducedMotion } = useMotion();
  const valid = Number.isFinite(value);
  const amount = valid ? clamp(value, 0, 100) : 0;
  const visual = React.useRef<HTMLSpanElement>(null);
  const paint = React.useCallback((position: number) => {
    if (visual.current) visual.current.style.transform = `scaleX(${clamp(position, 0, 100) / 100})`;
  }, []);
  useSpringEffect(amount, paint);
  return (
    <div
      className={['mp-data-progress', className].filter(Boolean).join(' ')}
      data-status={status}
      data-indeterminate={!valid || undefined}
      data-mp-reduced-motion={reducedMotion || undefined}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valid ? amount : undefined}
      aria-valuetext={statusLabel ? (valid ? `${amount}%, ${statusLabel}` : statusLabel) : undefined}
    >
      <span className="mp-data-progress-track" aria-hidden="true">
        <span
          className="mp-data-progress-fill"
          ref={visual}
          style={{ transform: `scaleX(${amount / 100})` }}
        />
      </span>
      <span className="mp-data-progress-number" aria-hidden="true">
        {valid ? <RollingNumber value={amount} format={{ maximumFractionDigits: 1 }} suffix="%" /> : '—'}
      </span>
    </div>
  );
}

export interface MorphicContextMenuAction {
  id: string;
  label: string;
  disabled?: boolean;
  /** Keep this action visually still and mark it with the danger color. */
  destructive?: boolean;
}

export interface MorphicContextMenuProps {
  /** Accessible name identifying the row whose actions this menu contains. */
  label: string;
  actions: readonly MorphicContextMenuAction[];
  onAction: (id: string) => void;
  className?: string;
}

/** A row action menu. Right-click and Shift+F10 also work on the owning row. */
export function MorphicContextMenu({ label, actions, onAction, className }: MorphicContextMenuProps) {
  assertTableIds(actions, 'action');
  return (
    <MorphicMenu
      contextual
      label={label}
      className={className}
      items={actions.map(({ id, ...action }) => ({ ...action, value: id }))}
      onSelect={onAction}
    />
  );
}
