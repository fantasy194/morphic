'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { assertTableIds } from './table-model.js';
import { feedbackKeyboard } from '../../../motion/feedback.js';
import { cornerStyle } from '../../../lib/geometry/corners.js';
import { SharedElement, SharedLayout } from '../../../motion/layout.js';
import { useMotion, useSpringEffect } from '../../../motion/provider.js';
import { RollingNumber } from '../../ui/rolling-number.js';
import { Menu as MorphicMenu } from '../../ui/menu.js';
import { Select } from '../../ui/select/select.js';
import { Icon } from '../../../primitives/icon.js';
import { cn } from '../../../lib/utils.js';

// These actions are shared by the table and its standalone sort control.
export const dataButtonClassName =
  'mp-data-button mp:[font:inherit] mp:[background:none] mp:border-0 mp:py-0 mp:px-2 mp:inline-flex mp:items-center mp:justify-center mp:gap-1.5 mp:min-w-0 mp:min-h-field-sm mp:text-inherit mp:cursor-pointer mp:relative mp:isolate mp:[touch-action:manipulation]';
const pageClassName =
  'mp-data-page mp:relative mp:isolate mp:flex-[0_0_32px] mp:grid mp:place-items-center mp:w-field-sm mp:h-field-sm mp:p-0 mp:border-0 mp:text-muted-foreground mp:bg-transparent mp:cursor-pointer mp:[touch-action:manipulation]';
const progressVariants = cva(
  'mp-data-progress mp:flex mp:items-center mp:gap-2 mp:min-w-0 mp:w-full mp:text-muted-foreground mp:text-caption mp:font-medium mp:leading-control mp:font-number mp:tabular-nums',
  {
    variants: {
      status: {
        normal: 'mp:[--mp-data-progress-color:var(--mp-accent)]',
        complete: 'mp:[--mp-data-progress-color:var(--mp-success,#168253)]',
        blocked: 'mp:[--mp-data-progress-color:var(--mp-danger)]',
        paused: 'mp:[--mp-data-progress-color:var(--mp-muted)]',
      },
    },
    defaultVariants: { status: 'normal' },
  },
);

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
        data-slot="table-sort"
        {...props}
        ref={ref}
        type="button"
        className={cn(dataButtonClassName, 'mp-data-sort', className)}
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
        <Icon
          name={
            direction === 'asc' ? 'chevron-up' : direction === 'desc' ? 'chevron-down' : 'chevrons-up-down'
          }
          size={14}
        />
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
  return <Icon name={next ? 'chevron-right' : 'chevron-left'} size={16} />;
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
      data-slot="pagination"
      {...feedbackKeyboard}
      aria-label={chinese ? '分页' : 'Pagination'}
      className={cn(
        'mp-data-pagination mp:box-border mp:flex mp:flex-wrap mp:min-w-0 mp:items-center mp:gap-0.5 mp:w-fit mp:max-w-full mp:text-foreground mp:font-sans mp:font-semibold mp:text-label mp:leading-none',
        className,
      )}
      style={cornerStyle(superellipse)}
      data-mp-reduced-motion={reducedMotion || undefined}
    >
      <span
        data-slot="pagination-links"
        className="mp-data-page-links mp:box-border mp:flex mp:items-center mp:[gap:inherit] mp:p-[3px] mp:min-w-0 mp:max-w-full mp:overflow-x-auto mp:overflow-y-hidden"
      >
        <SharedLayout>
          <button
            type="button"
            data-slot="pagination-previous"
            className={cn(pageClassName, 'mp-data-page-arrow')}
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
                  data-slot="pagination-page"
                  className={pageClassName}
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
                  <span className="mp-data-page-label mp:relative mp:z-1">{item}</span>
                </button>
              ) : (
                <span
                  key={item}
                  data-slot="pagination-gap"
                  aria-hidden="true"
                  className="mp-data-page-gap mp:grid mp:place-items-center mp:flex-[0_0_14px] mp:w-[14px] mp:text-muted-foreground mp:text-center mp:select-none"
                >
                  <Icon name="ellipsis" size={14} />
                </span>
              ),
            )}
          <button
            type="button"
            data-slot="pagination-next"
            className={cn(pageClassName, 'mp-data-page-arrow')}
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
  status?: NonNullable<VariantProps<typeof progressVariants>['status']>;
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
      data-slot="progress"
      className={cn(progressVariants({ status }), className)}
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
      <span
        data-slot="progress-track"
        className="mp-data-progress-track mp:flex-[1_1_48px] mp:min-w-field-sm mp:h-[4px] mp:overflow-hidden mp:rounded-[999px] mp:bg-track"
        aria-hidden="true"
      >
        <span
          data-slot="progress-indicator"
          className="mp-data-progress-fill mp:block mp:w-full mp:h-full mp:[border-radius:inherit] mp:bg-[var(--mp-data-progress-color)]"
          ref={visual}
          style={{ transform: `scaleX(${amount / 100})` }}
        />
      </span>
      <span
        data-slot="progress-value"
        className="mp-data-progress-number mp:flex-none mp:min-w-[35px] mp:whitespace-nowrap mp:text-end"
        aria-hidden="true"
      >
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
