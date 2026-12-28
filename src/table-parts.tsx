'use client';

import * as React from 'react';
import { assertTableIds } from './table-model.js';
import { feedbackKeyboard } from './feedback.js';
import { cornerStyle } from './corners.js';
import { SharedElement, SharedLayout } from './layout.js';
import { useMotion, useSpringEffect } from './motion.js';
import { RollingNumber } from './rolling-number.js';
import { Menu as MorphicMenu } from './menu.js';
import { Select } from './select.js';

type Language = 'en' | 'zh';
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface RowActivationOptions {
  language?: Language;
  /** Override the keyboard instruction, or pass null to omit it. */
  description?: string | null;
  disabled?: boolean;
  /** Defaults to 0, or -1 when disabled. */
  tabIndex?: number;
}

export type RowActivationEvent =
  React.MouseEvent<HTMLTableRowElement> | React.KeyboardEvent<HTMLTableRowElement>;
type PointerSession = { pointerId: number; x: number; y: number; cancelled: boolean };
const rowPointers = new WeakMap<HTMLTableRowElement, PointerSession>();
const nestedRowControl = [
  'a',
  'button',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  '[tabindex]',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="link"]',
  '[role="menuitem"]',
  '[role="radio"]',
  '[role="slider"]',
  '[role="tab"]',
  '[role="combobox"]',
  '[role="listbox"]',
  '[role="option"]',
  '[contenteditable]:not([contenteditable="false"])',
].join(',');

function rowContains(row: HTMLTableRowElement, target: EventTarget | null): target is Node {
  return !!target && typeof (target as Node).nodeType === 'number' && row.contains(target as Node);
}

function nestedControl(row: HTMLTableRowElement, target: Node) {
  const element = target.nodeType === 1 ? (target as Element) : target.parentElement;
  const control = element?.closest(nestedRowControl);
  return !!control && control !== row && row.contains(control);
}

function hasSelectedRowText(row: HTMLTableRowElement) {
  const selection = row.ownerDocument.getSelection();
  if (!selection || selection.isCollapsed) return false;
  for (let index = 0; index < selection.rangeCount; index++) {
    if (selection.getRangeAt(index).intersectsNode(row)) return true;
  }
  return false;
}

/** Keyboard and pointer activation for a native tr; nested controls keep their own actions. */
export function getRowActivationProps(
  onActivate: (event: RowActivationEvent) => void,
  { language = 'en', description, disabled = false, tabIndex }: RowActivationOptions = {},
): React.HTMLAttributes<HTMLTableRowElement> {
  const instruction =
    description === undefined
      ? language === 'zh'
        ? '按 Enter 或空格键操作'
        : 'Press Enter or Space to activate'
      : description;
  return {
    tabIndex: tabIndex ?? (disabled ? -1 : 0),
    'aria-description': disabled ? undefined : (instruction ?? undefined),
    'aria-disabled': disabled || undefined,
    onPointerDown(event) {
      const row = event.currentTarget;
      if (!rowContains(row, event.target) || !event.isPrimary || event.button !== 0) return;
      rowPointers.set(row, {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        cancelled: disabled || event.defaultPrevented,
      });
    },
    onPointerCancel(event) {
      if (!rowContains(event.currentTarget, event.target)) return;
      const session = rowPointers.get(event.currentTarget);
      if (session?.pointerId === event.pointerId) session.cancelled = true;
    },
    onClick(event) {
      const row = event.currentTarget;
      // Portal events can bubble through React even though their DOM target is
      // outside this row. They must not become row actions.
      if (!rowContains(row, event.target)) return;
      const session = rowPointers.get(row);
      rowPointers.delete(row);
      if (disabled || event.defaultPrevented || event.button !== 0 || nestedControl(row, event.target))
        return;
      if (
        session &&
        (session.cancelled || Math.hypot(event.clientX - session.x, event.clientY - session.y) > 5)
      )
        return;
      if (event.detail > 0 && hasSelectedRowText(row)) return;
      onActivate(event);
    },
    onKeyDown(event) {
      if (
        disabled ||
        event.defaultPrevented ||
        event.nativeEvent.isComposing ||
        event.target !== event.currentTarget ||
        (event.key !== 'Enter' && event.key !== ' ')
      )
        return;
      event.preventDefault();
      onActivate(event);
    },
  };
}

export interface MorphicSortButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  /** Accepted sort direction. Omit when this column is not sorted. */
  direction?: 'asc' | 'desc' | null;
  children: React.ReactNode;
}

/** A native table header action. Put aria-sort on the owning th. */
export const MorphicSortButton = React.forwardRef<HTMLButtonElement, MorphicSortButtonProps>(
  function MorphicSortButton(
    { direction, children, className, style, onKeyDownCapture, onKeyUpCapture, onBlurCapture, ...props },
    ref,
  ) {
    const { superellipse, reducedMotion } = useMotion();
    return (
      <button
        {...props}
        ref={ref}
        type="button"
        className={['mp-data-button', 'mp-data-sort', className].filter(Boolean).join(' ')}
        data-direction={direction ?? undefined}
        data-mp-reduced={reducedMotion || undefined}
        style={{ ...cornerStyle(superellipse), ...style }}
        onKeyDownCapture={(event) => {
          onKeyDownCapture?.(event);
          if (!event.defaultPrevented) feedbackKeyboard.onKeyDownCapture(event);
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
        <span>{children}</span>
        <svg
          width="13"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          aria-hidden="true"
          focusable="false"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {direction !== 'desc' && <path d="M4 6.5 8 2.5l4 4" />}
          {direction !== 'asc' && <path d="m4 9.5 4 4 4-4" />}
        </svg>
      </button>
    );
  },
);

export interface MorphicPaginationProps {
  /** Page numbers start at one. A pageCount of zero represents no pages. */
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  language?: Language;
  disabled?: boolean;
  className?: string;
  /** Enable the optional rows-per-page selector with a controlled size. */
  pageSize?: number;
  pageSizes?: readonly number[];
  onPageSizeChange?: (pageSize: number) => void;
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
  pageSize,
  pageSizes = [10, 20, 50],
  onPageSizeChange,
}: MorphicPaginationProps) {
  const { superellipse, reducedMotion } = useMotion();
  const count = Number.isFinite(pageCount) ? Math.max(0, Math.floor(pageCount)) : 0;
  const current = Number.isInteger(page) && page >= 1 && page <= count ? page : 0;
  const chinese = language === 'zh';
  const pageText = (number: number) => (chinese ? `第 ${number} 页` : `Page ${number}`);
  const validSize = pageSize !== undefined && Number.isInteger(pageSize) && pageSize > 0;
  const sizes = Array.from(new Set([...pageSizes, ...(validSize ? [pageSize] : [])]))
    .filter((size) => Number.isInteger(size) && size > 0)
    .sort((a, b) => a - b);
  return (
    <nav
      {...feedbackKeyboard}
      aria-label={chinese ? '分页' : 'Pagination'}
      className={['mp-data-pagination', className].filter(Boolean).join(' ')}
      style={cornerStyle(superellipse)}
      data-mp-reduced-motion={reducedMotion || undefined}
    >
      <span className="mp-data-page-links">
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
      </span>
      {validSize && onPageSizeChange && sizes.length > 0 && (
        <Select
          className="mp-data-page-size"
          label={chinese ? '每页行数' : 'Rows per page'}
          size="compact"
          disabled={disabled}
          value={String(pageSize)}
          items={sizes.map((size) => ({
            value: String(size),
            label: chinese ? `每页 ${size} 条` : `${size} / page`,
          }))}
          onValueChange={(size) => {
            const next = Number(size);
            if (next !== pageSize && sizes.includes(next)) onPageSizeChange(next);
          }}
        />
      )}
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
