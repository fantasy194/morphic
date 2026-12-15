'use client';

import * as React from 'react';
import { flushSync } from 'react-dom';
import { Menu } from '@base-ui/react/menu';
import { assertTableIds } from './table-model.js';
import { feedbackKeyboard } from './feedback.js';
import { usePortalSettings } from './portal-settings.js';
import { cornerStyle } from './corners.js';
import { JointPaint } from './joint-paint.js';
import { menuJoin } from './table-menu-geometry.js';
import { superellipsePath } from './superellipse.js';
import { SharedElement, SharedLayout } from './layout.js';
import { useMotion, useSpring, useSpringEffect } from './motion.js';
import { RollingNumber } from './rolling-number.js';

type Language = 'en' | 'zh';
const useClientLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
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

type AnchorBox = {
  x: number;
  width: number;
  height: number;
  sourceX: number;
  sourceY: number;
  sourceRadiusX: number;
  sourceRadiusY: number;
  popupWidth: number;
  popupHeight: number;
  side: string;
};

interface ContextPopupProps {
  open: boolean;
  label: string;
  actions: readonly MorphicContextMenuAction[];
  onAction: (id: string) => void;
  onAnchorHidden: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  rowAnchor: HTMLElement | null;
  returnTo: HTMLElement | null;
}

/**
 * This child mounts only while the portal is present. A long table therefore
 * creates a spring and geometry observer for the open menu alone.
 */
function ContextPopup({
  open,
  label,
  actions,
  onAction,
  onAnchorHidden,
  triggerRef,
  rowAnchor,
  returnTo,
}: ContextPopupProps) {
  const { reducedMotion, fusionBlur, superellipse, radius } = useMotion();
  const popupRef = React.useRef<HTMLDivElement>(null);
  const positionerRef = React.useRef<HTMLDivElement>(null);
  const anchorHidden = React.useRef(false);
  const [box, setBox] = React.useState<AnchorBox | null>(null);
  const measuredBox = React.useRef<AnchorBox | null>(null);
  const [visibleFocus, setVisibleFocus] = React.useState(false);
  const portalSettings = usePortalSettings(triggerRef, open);
  const progress = useSpring(open ? 1 : 0, { from: 0, immediate: open && visibleFocus });
  const p = clamp(progress, 0, 1);

  React.useEffect(() => {
    if (open) anchorHidden.current = false;
    else setVisibleFocus(false);
  }, [open]);

  // Once the source row is clipped, close the detached menu and let the
  // scroll position remain where the user put it.
  useClientLayoutEffect(() => {
    if (!open) return;
    const positioner = positionerRef.current;
    if (!positioner || typeof MutationObserver === 'undefined') return;
    let frame = 0;
    const check = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (positioner.hasAttribute('data-anchor-hidden')) {
          anchorHidden.current = true;
          onAnchorHidden();
        }
      });
    };
    const observer = new MutationObserver(check);
    observer.observe(positioner, { attributes: true, attributeFilter: ['data-anchor-hidden'] });
    check();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [open, onAnchorHidden]);

  // The portal stays mounted while the menu retracts. Keep following its
  // source until unmount so the connection also stays tangent on dismissal.
  useClientLayoutEffect(() => {
    let scheduled = 0;
    let trackingUntil = 0;
    const measure = (syncPaint = false) => {
      const source = rowAnchor ?? triggerRef.current;
      const popup = popupRef.current;
      if (!source || !popup) return;
      const sourceRect = source.getBoundingClientRect();
      const popupRect = popup.getBoundingClientRect();
      if (!sourceRect.width || !sourceRect.height || !popupRect.width || !popupRect.height) return;
      const popupStyle = getComputedStyle(popup);
      const popupWidth = parseFloat(popupStyle.width) || popupRect.width;
      const popupHeight = parseFloat(popupStyle.height) || popupRect.height;
      const scaleX = popupRect.width / popupWidth;
      const scaleY = popupRect.height / popupHeight;
      if (!(scaleX > 0 && scaleY > 0)) return;
      const width = Math.min(sourceRect.width / scaleX, popupWidth);
      const height = Math.min(sourceRect.height / scaleY, popupHeight);
      let paintScaleX = 1;
      let paintScaleY = 1;
      if (!rowAnchor) {
        const transform = getComputedStyle(source, '::before').transform.match(/^matrix\(([^)]+)\)$/);
        if (transform) {
          const [a, b, c, d] = transform[1].split(',').map(Number);
          if ([a, b, c, d].every(Number.isFinite)) {
            paintScaleX = Math.hypot(a, b);
            paintScaleY = Math.hypot(c, d);
          }
        }
      }
      const next: AnchorBox = {
        x: clamp((sourceRect.left - popupRect.left) / scaleX, 0, Math.max(0, popupWidth - width)),
        width,
        height,
        sourceX: (sourceRect.left + sourceRect.width / 2 - popupRect.left) / scaleX,
        sourceY: (sourceRect.top + sourceRect.height / 2 - popupRect.top) / scaleY,
        sourceRadiusX: (sourceRect.width * paintScaleX) / (2 * scaleX),
        sourceRadiusY: (sourceRect.height * paintScaleY) / (2 * scaleY),
        popupWidth,
        popupHeight,
        side: popup.dataset.side ?? 'bottom',
      };
      const previous = measuredBox.current;
      if (
        previous &&
        previous.side === next.side &&
        (
          [
            'x',
            'width',
            'height',
            'sourceX',
            'sourceY',
            'sourceRadiusX',
            'sourceRadiusY',
            'popupWidth',
            'popupHeight',
          ] as const
        ).every((key) => Math.abs(previous[key] - next[key]) < 0.035)
      )
        return;
      measuredBox.current = next;
      // A CSS transform can advance independently of React's scheduler. Only
      // during that bounded transition, commit the matching join in this
      // animation frame so it cannot lag behind the painted source.
      if (syncPaint) flushSync(() => setBox(next));
      else setBox(next);
    };
    const tick = () => {
      scheduled = 0;
      measure(performance.now() < trackingUntil);
      if (performance.now() < trackingUntil) scheduled = requestAnimationFrame(tick);
    };
    const schedule = () => {
      if (!scheduled) scheduled = requestAnimationFrame(tick);
    };
    const source = rowAnchor ?? triggerRef.current;
    const trackPaint = () => {
      if (!source || rowAnchor) return;
      const style = getComputedStyle(source, '::before');
      const durations = style.transitionDuration.split(',').map((value) => {
        const n = parseFloat(value);
        return Number.isFinite(n) ? n * (value.trim().endsWith('ms') ? 1 : 1000) : 0;
      });
      const delay = style.transitionDelay.split(',').map((value) => {
        const n = parseFloat(value);
        return Number.isFinite(n) ? n * (value.trim().endsWith('ms') ? 1 : 1000) : 0;
      });
      const time = Math.min(5000, Math.max(0, ...durations) + Math.max(0, ...delay) + 80);
      trackingUntil = Math.max(trackingUntil, performance.now() + time);
      schedule();
    };
    measure();
    if (source && !rowAnchor && !reducedMotion) trackPaint();
    else schedule();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    if (source) observer?.observe(source);
    if (popupRef.current) observer?.observe(popupRef.current);
    source?.addEventListener('transitionrun', trackPaint);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    return () => {
      if (scheduled) cancelAnimationFrame(scheduled);
      observer?.disconnect();
      source?.removeEventListener('transitionrun', trackPaint);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
    };
  }, [open, triggerRef, rowAnchor, reducedMotion]);

  const surfaceLeft = box ? box.x * (1 - p) : 0;
  const surfaceWidth = box ? box.width + (box.popupWidth - box.width) * p : 0;
  const surfaceHeight = box ? box.height + (box.popupHeight - box.height) * p : 0;
  const isTop = box?.side === 'top';
  const surfaceTop = box && isTop ? box.popupHeight - surfaceHeight : 0;
  const surfaceStyle: React.CSSProperties = box
    ? {
        left: surfaceLeft,
        top: surfaceTop,
        width: surfaceWidth,
        height: surfaceHeight,
      }
    : { visibility: reducedMotion || p >= 1 ? 'visible' : 'hidden' };
  const contentOpacity = visibleFocus || reducedMotion ? 1 : clamp((p - 0.7) / 0.22, 0, 1);
  const finalFocus = () => {
    if (anchorHidden.current) return false;
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      !popupRef.current?.contains(active) &&
      active !== triggerRef.current &&
      (!rowAnchor || active !== returnTo)
    )
      return false;
    return rowAnchor ? (returnTo?.isConnected ? returnTo : false) : true;
  };

  const surfaceRadius = Math.min(13, surfaceWidth / 2, surfaceHeight / 2);
  const surfacePath = superellipsePath(surfaceWidth, surfaceHeight, superellipse, surfaceRadius);
  const seam =
    box && !rowAnchor && (box.side === 'top' || box.side === 'bottom')
      ? menuJoin({
          source: { x: box.sourceX, y: box.sourceY, rx: box.sourceRadiusX, ry: box.sourceRadiusY },
          surface: {
            x: surfaceLeft,
            y: surfaceTop,
            width: surfaceWidth,
            height: surfaceHeight,
            radius: surfaceRadius,
          },
          popupHeight: box.popupHeight,
          side: box.side,
          exponent: superellipse,
          radius: Math.max(
            1,
            Math.min(radius * 0.65, box.sourceRadiusX * 0.85, box.sourceRadiusY * 0.85, 14),
          ),
          blur: fusionBlur * (1 + 1.875 * Math.sin(Math.PI * p)),
        })
      : null;
  return (
    <Menu.Positioner
      ref={positionerRef}
      className="mp-data-menu-positioner"
      anchor={rowAnchor ?? undefined}
      sideOffset={0}
      align="end"
      collisionPadding={8}
    >
      <Menu.Popup
        ref={popupRef}
        className="mp-data-menu-popup"
        style={
          {
            ...cornerStyle(superellipse),
            ...portalSettings.style,
          } as React.CSSProperties
        }
        aria-label={label}
        finalFocus={finalFocus}
        aria-hidden={!open || undefined}
        inert={!open || undefined}
        data-mp-theme={portalSettings.theme}
        data-mp-reduced-motion={reducedMotion || undefined}
        data-mp-focus-visible={(open && visibleFocus) || undefined}
        onFocusCapture={(event) => {
          if (event.target instanceof Element && event.target.matches(':focus-visible'))
            setVisibleFocus(true);
        }}
        onBlurCapture={(event) => {
          if (event.target instanceof Element)
            event.target.closest('.mp-data-menu-item')?.removeAttribute('data-mp-pressed');
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setVisibleFocus(false);
        }}
        onKeyDownCapture={(event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          const item = event.target instanceof Element ? event.target.closest('.mp-data-menu-item') : null;
          if (item && !item.hasAttribute('data-disabled') && !item.hasAttribute('data-destructive'))
            item.setAttribute('data-mp-pressed', '');
        }}
        onKeyUpCapture={(event) => {
          if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof Element)
            event.target.closest('.mp-data-menu-item')?.removeAttribute('data-mp-pressed');
        }}
      >
        {box && surfacePath && (
          <svg
            className="mp-data-menu-surface"
            aria-hidden="true"
            viewBox={`0 0 ${surfaceWidth} ${surfaceHeight}`}
            preserveAspectRatio="none"
            style={surfaceStyle}
          >
            <path d={surfacePath} />
          </svg>
        )}
        {box && seam && (
          <svg
            className="mp-data-menu-seam"
            viewBox={`0 0 ${box.popupWidth} ${box.popupHeight}`}
            aria-hidden="true"
          >
            <JointPaint d={seam.d} bounds={seam.bounds} blur={fusionBlur} release={Math.sin(Math.PI * p)} />
          </svg>
        )}
        <div
          className="mp-data-menu-items"
          style={{ opacity: contentOpacity, pointerEvents: open && contentOpacity > 0.9 ? 'auto' : 'none' }}
        >
          {actions.map((action) => (
            <Menu.Item
              key={action.id}
              className="mp-data-menu-item"
              disabled={action.disabled}
              data-destructive={action.destructive || undefined}
              onClick={() => onAction(action.id)}
            >
              {action.label}
            </Menu.Item>
          ))}
        </div>
      </Menu.Popup>
    </Menu.Positioner>
  );
}

/** A row action menu. Right-click and Shift+F10 also work on the owning row. */
export function MorphicContextMenu({ label, actions, onAction, className }: MorphicContextMenuProps) {
  assertTableIds(actions, 'action');
  const [open, setOpen] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const [keyPressed, setKeyPressed] = React.useState(false);
  const [rowAnchor, setRowAnchor] = React.useState<HTMLElement | null>(null);
  const [returnTo, setReturnTo] = React.useState<HTMLElement | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const activePointer = React.useRef<number | null>(null);
  const activeKey = React.useRef<string | null>(null);
  const { reducedMotion } = useMotion();
  const closeForHiddenAnchor = React.useCallback(() => setOpen(false), []);

  React.useEffect(() => {
    if (open || (!rowAnchor && !returnTo)) return;
    const timeout = window.setTimeout(() => {
      setRowAnchor(null);
      setReturnTo(null);
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [open, rowAnchor, returnTo]);

  const release = React.useCallback((event: Event) => {
    if (event.type !== 'blur' && (event as PointerEvent).pointerId !== activePointer.current) return;
    activePointer.current = null;
    setPressed(false);
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', release);
    window.removeEventListener('blur', release);
  }, []);
  const releaseKey = React.useCallback((event: Event) => {
    if (event.type !== 'blur' && (event as KeyboardEvent).key !== activeKey.current) return;
    activeKey.current = null;
    setKeyPressed(false);
    window.removeEventListener('keyup', releaseKey);
    window.removeEventListener('blur', releaseKey);
  }, []);
  React.useEffect(
    () => () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
      window.removeEventListener('keyup', releaseKey);
      window.removeEventListener('blur', releaseKey);
    },
    [release, releaseKey],
  );

  React.useEffect(() => {
    const trigger = triggerRef.current;
    const row = trigger?.closest('tr');
    if (!row || !trigger || !actions.length) return;
    const canOpenFrom = (target: EventTarget | null) => {
      if (!(target instanceof Element) || target.closest('tr') !== row) return false;
      const interactive = target.closest(
        'button, input, textarea, select, a[href], [contenteditable]:not([contenteditable="false"]), [role="button"]',
      );
      return !interactive || interactive === trigger;
    };
    const openFromRow = (event: MouseEvent | KeyboardEvent) => {
      if (!canOpenFrom(event.target)) return;
      event.preventDefault();
      const target = event.target as Element;
      const anchor = trigger.contains(target) ? null : (target.closest<HTMLElement>('td, th') ?? row);
      setRowAnchor(anchor);
      setReturnTo(document.activeElement instanceof HTMLElement ? document.activeElement : null);
      if (!anchor) trigger.focus({ preventScroll: true });
      setOpen(true);
    };
    const onContextMenu = (event: MouseEvent) => openFromRow(event);
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') openFromRow(event);
    };
    row.addEventListener('contextmenu', onContextMenu);
    row.addEventListener('keydown', onKeyDown);
    return () => {
      row.removeEventListener('contextmenu', onContextMenu);
      row.removeEventListener('keydown', onKeyDown);
    };
  }, [actions.length]);

  return (
    <Menu.Root
      open={open}
      onOpenChange={(next, details) => {
        setOpen(next);
        if (!next && details.reason === 'escape-key') {
          // A second open can interrupt the first exit. Restore the current
          // origin now, before that older transition disposes its focus guards.
          const target =
            rowAnchor && returnTo?.isConnected && returnTo !== document.body ? returnTo : triggerRef.current;
          target?.focus({ preventScroll: true });
        }
      }}
      modal={false}
    >
      <span className="mp-data-row-focus" aria-hidden="true">
        <span />
      </span>
      <Menu.Trigger
        ref={triggerRef}
        className={['mp-data-menu-trigger', className].filter(Boolean).join(' ')}
        aria-label={label}
        disabled={actions.length === 0}
        data-mp-reduced-motion={reducedMotion || undefined}
        data-mp-pressed={pressed || keyPressed || undefined}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary || activePointer.current !== null) return;
          if (!open) setRowAnchor(null);
          activePointer.current = event.pointerId;
          setPressed(true);
          window.addEventListener('pointerup', release);
          window.addEventListener('pointercancel', release);
          window.addEventListener('blur', release);
        }}
        onKeyDownCapture={(event) => {
          if (!open && ['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) setRowAnchor(null);
          if ((event.key !== 'Enter' && event.key !== ' ') || event.repeat || activeKey.current !== null)
            return;
          activeKey.current = event.key;
          setKeyPressed(true);
          window.addEventListener('keyup', releaseKey);
          window.addEventListener('blur', releaseKey);
        }}
      >
        <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <circle cx="4" cy="10" r="1.4" />
          <circle cx="10" cy="10" r="1.4" />
          <circle cx="16" cy="10" r="1.4" />
        </svg>
      </Menu.Trigger>
      <Menu.Portal role="region" aria-label={label}>
        <ContextPopup
          open={open}
          label={label}
          actions={actions}
          onAction={onAction}
          onAnchorHidden={closeForHiddenAnchor}
          triggerRef={triggerRef}
          rowAnchor={rowAnchor}
          returnTo={returnTo}
        />
      </Menu.Portal>
    </Menu.Root>
  );
}
