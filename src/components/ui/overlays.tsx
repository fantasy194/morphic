'use client';

import * as React from 'react';
import { Popover } from '@base-ui/react/popover';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { feedbackKeyboard } from '../../motion/feedback.js';
import { Icon } from '../../primitives/icon.js';
import { usePortalSettings } from '../../hooks/portal-settings.js';
import { useIntrinsicHeight } from '../../motion/height-spring.js';
import { useSheetWidth } from '../../hooks/sheet-width.js';
import { Menu as MorphicMenu, type MenuItem, type MenuProps } from './menu.js';
import { popoverFrame, type ContourBox } from '../../lib/geometry/popover-contour.js';
import { cn } from '../../lib/utils.js';

/** A menu action. The label is always exposed to assistive technology. */
export interface LiquidMenuItem extends MenuItem {}

export interface LiquidMenuProps extends Omit<MenuProps, 'contextual' | 'contextTargetRef' | 'items'> {
  items: LiquidMenuItem[];
}

/** A compact quick-action menu. */
export function LiquidMenu(props: LiquidMenuProps) {
  return <MorphicMenu {...props} />;
}

const useClientLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const popoverPadding = 8;

function useControllableOpen(
  open: boolean | undefined,
  defaultOpen: boolean | undefined,
  onOpenChange: ((open: boolean) => void) | undefined,
) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen ?? false);
  const current = open ?? internalOpen;
  const change = (next: boolean) => {
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };
  return [current, change] as const;
}

function OverlayBody({
  className,
  slot,
  children,
}: {
  className: string;
  slot: string;
  children: React.ReactNode;
}) {
  const { ref, viewport, revealFocus } = useIntrinsicHeight();
  return (
    <div className={className} data-slot={slot} ref={viewport} onFocusCapture={revealFocus}>
      <div className="mp-overlay-layout" ref={ref}>
        {children}
      </div>
    </div>
  );
}

/** Classes for the visible parts of a popover or dialog, including portalled parts. */
export interface OverlayClassNames {
  trigger?: string;
  positioner?: string;
  backdrop?: string;
  viewport?: string;
  popup?: string;
  surface?: string;
  inner?: string;
  heading?: string;
  title?: string;
  close?: string;
  content?: string;
  description?: string;
}

export interface MorphingPopoverProps {
  trigger: React.ReactNode;
  /** Accessible name for an icon-only trigger. */
  triggerLabel?: string;
  /** Square icon trigger size in CSS pixels (minimum 24). Omit for a content-sized button. */
  triggerSize?: number;
  /** Align along the trigger. On the left and right, start is the top and end is the bottom. */
  align?: 'start' | 'center' | 'end';
  /** Preferred physical side. A side panel can flip to the opposite edge to stay on screen. */
  side?: 'top' | 'bottom' | 'left' | 'right';
  /** Gap in CSS pixels. Zero joins the panel to its trigger. A positive gap detaches it. */
  gap?: number;
  /** Preferred panel width in CSS pixels, the trigger's width, or the content's natural width. */
  width?: number | 'trigger' | 'content';
  /** Lower bound for compact content, capped by the available viewport. */
  minWidth?: number;
  /** A field or action to focus when the panel opens. */
  initialFocusRef?: React.RefObject<HTMLElement | null>;
  title: React.ReactNode;
  children: React.ReactNode;
  closeLabel?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  classNames?: OverlayClassNames;
}

interface PopoverAnchorBox {
  trigger: ContourBox;
  panel: ContourBox;
  side: NonNullable<MorphingPopoverProps['side']>;
}

function sameContourBox(a: ContourBox, b: ContourBox) {
  return (
    (['x', 'y', 'width', 'height'] as const).every((key) => Math.abs(a[key] - b[key]) < 0.25) &&
    (['rx', 'ry', 'exponent'] as const).every((key) => Math.abs(a[key] - b[key]) < 0.001)
  );
}

function measuredCorner(element: HTMLElement, width: number, height: number) {
  const style = getComputedStyle(element);
  const [horizontal, vertical = horizontal] = style.borderTopLeftRadius.split(/\s+/);
  const dimension = (value: string, reference: number) => {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? (value.endsWith('%') ? (parsed * reference) / 100 : parsed) : 0;
  };
  const shape = style.getPropertyValue('corner-shape');
  const match = shape.match(/superellipse\(([-\d.]+)\)/);
  return {
    rx: dimension(horizontal, width),
    ry: dimension(vertical, height),
    exponent: match ? Math.max(2, Math.min(5, 2 ** Number(match[1]))) : 2,
  };
}

/** A non-modal surface that grows from its trigger. */
export function MorphingPopover({
  trigger,
  triggerLabel,
  triggerSize,
  align = 'end',
  side = 'bottom',
  gap = 0,
  width,
  minWidth,
  initialFocusRef,
  title,
  children,
  closeLabel = 'Close popover',
  open,
  defaultOpen,
  onOpenChange,
  classNames,
}: MorphingPopoverProps) {
  const [isOpen, changeOpen] = useControllableOpen(open, defaultOpen, onOpenChange);
  const { reducedMotion, superellipse } = useMotion();
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const [popupElement, setPopupElement] = React.useState<HTMLDivElement | null>(null);
  const surfaceRef = React.useRef<HTMLSpanElement>(null);
  const clipId = 'mp-popover-clip-' + React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const portalSettings = usePortalSettings(triggerRef, isOpen);
  const { width: sheetWidth, prepare } = useSheetWidth(triggerRef, isOpen && width === 'trigger');
  const offset = Number.isFinite(gap) ? Math.max(0, gap) : 0;
  const horizontal = side === 'left' || side === 'right';
  const iconSize =
    triggerSize && triggerSize > 0 && Number.isFinite(triggerSize) ? Math.max(24, triggerSize) : undefined;
  const viewportWidth = 'min(calc(100vw - 24px), var(--available-width, 100vw))';
  const panelWidth =
    width === 'content'
      ? 'max-content'
      : width === 'trigger'
        ? sheetWidth
        : width && width > 0 && Number.isFinite(width)
          ? width
          : undefined;
  const minimum =
    minWidth && minWidth > 0 && Number.isFinite(minWidth)
      ? 'min(' + minWidth + 'px, ' + viewportWidth + ')'
      : undefined;
  const [anchorBox, setAnchorBox] = React.useState<PopoverAnchorBox | null>(null);
  const [preferVertical, setPreferVertical] = React.useState(false);
  const [visibleFocus, setVisibleFocus] = React.useState(false);
  // If a keyboard user enters the popup during its opening, make the whole
  // surface visible immediately so focus is never shown over empty space.
  const progress = useSpring(isOpen ? 1 : 0, { from: isOpen ? 1 : 0, immediate: isOpen && visibleFocus });
  const p = Math.max(0, Math.min(progress, 1.02));

  React.useEffect(() => {
    if (!isOpen) setVisibleFocus(false);
  }, [isOpen]);
  React.useEffect(() => {
    if (!isOpen && progress === 0) {
      setAnchorBox(null);
      setPreferVertical(false);
    }
  }, [isOpen, progress]);

  useClientLayoutEffect(() => {
    if (!isOpen || !popupElement) return;
    const positioner = popupElement.closest<HTMLElement>('.mp-overlay-positioner');
    let frame = 0;
    const measure = () => {
      frame = 0;
      const triggerElement = triggerRef.current;
      const surface = surfaceRef.current;
      if (!triggerElement || !surface) return;
      const triggerRect = triggerElement.getBoundingClientRect();
      if (!triggerRect.width || !triggerRect.height) return;
      // Keep sidebar panels lateral when they can still fit a heading and
      // close button. Check the viewport, never the panel width we constrain.
      if (horizontal) {
        const viewport = triggerElement.ownerDocument.documentElement;
        const clearance = offset + popoverPadding;
        setPreferVertical(
          Math.max(triggerRect.left, viewport.clientWidth - triggerRect.right) - clearance < 128 &&
            Math.max(triggerRect.top, viewport.clientHeight - triggerRect.bottom) - clearance >= 96,
        );
      }
      // Base UI mounts the positioner hidden at (0, 0). Using that origin
      // would add the final offset twice on the first visible frame.
      if (positioner?.style.opacity === '0') return;
      const popupRect = popupElement.getBoundingClientRect();
      if (!popupRect.width || !popupRect.height) return;
      const placement = popupElement.dataset.side;
      const next: PopoverAnchorBox = {
        side:
          placement === 'top' || placement === 'bottom' || placement === 'left' || placement === 'right'
            ? placement
            : side,
        trigger: {
          x: triggerRect.left - popupRect.left,
          y: triggerRect.top - popupRect.top,
          width: triggerRect.width,
          height: triggerRect.height,
          ...measuredCorner(triggerElement, triggerRect.width, triggerRect.height),
        },
        panel: {
          x: 0,
          y: 0,
          width: popupRect.width,
          height: popupRect.height,
          ...measuredCorner(surface, popupRect.width, popupRect.height),
        },
      };
      setAnchorBox((previous) =>
        previous &&
        previous.side === next.side &&
        sameContourBox(previous.trigger, next.trigger) &&
        sameContourBox(previous.panel, next.panel)
          ? previous
          : next,
      );
    };
    const scheduleMeasure = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    // Portal tokens can arrive a frame after the source changes. A new radius
    // or exponent changes the contour without notifying ResizeObserver.
    measure();
    // Base UI may update the Positioner after mount or during collision checks.
    scheduleMeasure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure);
    if (triggerRef.current) observer?.observe(triggerRef.current);
    observer?.observe(popupElement);
    // A layout shift can change the positioner's placement without resizing
    // either element. Observe its coordinates, never our animated SVG.
    const placement = typeof MutationObserver === 'undefined' ? null : new MutationObserver(scheduleMeasure);
    if (positioner)
      placement?.observe(positioner, {
        attributes: true,
        attributeFilter: ['style', 'data-side', 'data-align'],
      });
    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      placement?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [
    isOpen,
    popupElement,
    horizontal,
    align,
    side,
    offset,
    panelWidth,
    minimum,
    superellipse,
    portalSettings.style,
    portalSettings.theme,
    portalSettings.dir,
    classNames?.trigger,
    classNames?.surface,
    classNames?.popup,
  ]);

  const contour = anchorBox
    ? popoverFrame(anchorBox.trigger, anchorBox.panel, anchorBox.side, p, offset > 0)
    : null;
  const surfaceStyle: React.CSSProperties =
    anchorBox && contour
      ? {
          left: contour.surface.x,
          top: contour.surface.y,
          width: p === 1 ? '100%' : contour.surface.width,
          // Track the frame's actual height, even before ResizeObserver reports it.
          height: p === 1 ? '100%' : 'calc(' + p * 100 + '% + ' + (1 - p) * anchorBox.trigger.height + 'px)',
        }
      : { visibility: reducedMotion || p >= 1 ? 'visible' : 'hidden' };
  const contentOpacity = Math.max(0, Math.min(1, (p - 0.9) / 0.1));
  return (
    <Popover.Root
      open={isOpen}
      onOpenChange={(next) => {
        if (next && width === 'trigger') prepare();
        changeOpen(next);
      }}
    >
      <Popover.Trigger
        ref={triggerRef}
        className={cn('mp-overlay-trigger mp-popover-trigger', classNames?.trigger)}
        data-slot="popover-trigger"
        data-mp-square={iconSize ? '' : undefined}
        data-mp-popover-painted={(isOpen || p > 0) && anchorBox ? '' : undefined}
        data-mp-feedback-reduced={reducedMotion ? '' : undefined}
        {...feedbackKeyboard}
        style={{ ...cornerStyle(superellipse), width: iconSize, height: iconSize }}
        aria-label={triggerLabel}
      >
        {trigger}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          positionMethod="fixed"
          className={cn('mp-overlay-positioner', classNames?.positioner)}
          data-slot="popover-positioner"
          dir={portalSettings.dir}
          side={horizontal && preferVertical ? 'bottom' : side}
          sideOffset={offset}
          align={align}
          collisionPadding={popoverPadding}
          collisionAvoidance={
            horizontal ? { side: 'flip', align: 'shift', fallbackAxisSide: 'none' } : undefined
          }
        >
          <Popover.Popup
            ref={setPopupElement}
            className={cn('mp-popover-popup', classNames?.popup)}
            data-slot="popover-popup"
            dir={portalSettings.dir}
            initialFocus={initialFocusRef}
            data-detached={offset > 0 || undefined}
            style={{
              ...cornerStyle(superellipse),
              ...portalSettings.style,
              width: panelWidth,
              minWidth: minimum,
              maxWidth: viewportWidth,
            }}
            data-mp-theme={portalSettings.theme}
            data-mp-reduced-motion={reducedMotion || undefined}
            data-mp-feedback-reduced={reducedMotion ? '' : undefined}
            {...feedbackKeyboard}
            data-mp-focus-visible={(isOpen && visibleFocus) || undefined}
            onFocusCapture={(event) => {
              if (event.target instanceof Element && event.target.matches(':focus-visible'))
                setVisibleFocus(true);
            }}
            onBlurCapture={(event) => {
              feedbackKeyboard.onBlurCapture(event);
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setVisibleFocus(false);
            }}
          >
            <span
              ref={surfaceRef}
              className={cn('mp-popover-surface', classNames?.surface)}
              data-slot="popover-surface"
              data-mp-outlined={contour ? '' : undefined}
              aria-hidden="true"
              style={surfaceStyle}
            />
            {anchorBox && contour && (
              <svg
                className="mp-popover-outline"
                viewBox={`0 0 ${anchorBox.panel.width} ${anchorBox.panel.height}`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
                    <path d={contour.cutout} clipRule="evenodd" />
                  </clipPath>
                </defs>
                <g transform={contour.transform}>
                  <path className="mp-popover-outline__fill" d={contour.path} clipPath={`url(#${clipId})`} />
                  <path className="mp-popover-outline__line" d={contour.path} />
                </g>
              </svg>
            )}
            <div
              className={cn('mp-popover-inner', classNames?.inner)}
              data-slot="popover-inner"
              style={{
                opacity: contentOpacity,
                pointerEvents: isOpen && contentOpacity > 0.9 ? 'auto' : 'none',
              }}
            >
              <div className={cn('mp-overlay-heading', classNames?.heading)} data-slot="popover-heading">
                <Popover.Title
                  className={cn('mp-overlay-title', classNames?.title)}
                  data-slot="popover-title"
                >
                  {title}
                </Popover.Title>
                <Popover.Close
                  className={cn('mp-overlay-close', classNames?.close)}
                  data-slot="popover-close"
                  aria-label={closeLabel}
                >
                  <Icon name="x" size={20} />
                </Popover.Close>
              </div>
              <OverlayBody className={cn('mp-popover-content', classNames?.content)} slot="popover-content">
                {children}
              </OverlayBody>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export interface DialogProps {
  /** Omit when the owner opens the dialog with controlled state. */
  trigger?: React.ReactNode;
  /** Accessible name for an icon-only trigger. */
  triggerLabel?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  closeLabel?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Show the built-in close action. Provide another way to close when false. */
  showCloseButton?: boolean;
  /** Whether an outside pointer press requests closure. Defaults to true. */
  dismissOnOutsidePress?: boolean;
  /** Whether Escape requests closure. Defaults to true. */
  dismissOnEscape?: boolean;
  /** Called after the close transition finishes, including a controlled close. */
  onAfterClose?: () => void;
  /** Explicit focus target after closing, useful when an external trigger opens the dialog. */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  classNames?: OverlayClassNames;
}

/** An accessible modal dialog with interruptible surface motion. */
export function Dialog({
  trigger,
  triggerLabel,
  title,
  description,
  children,
  closeLabel = 'Close dialog',
  open,
  defaultOpen,
  onOpenChange,
  showCloseButton = true,
  dismissOnOutsidePress = true,
  dismissOnEscape = true,
  onAfterClose,
  returnFocusRef,
  classNames,
}: DialogProps) {
  const [isOpen, changeOpen] = useControllableOpen(open, defaultOpen, onOpenChange);
  const { reducedMotion, superellipse } = useMotion();
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const sourceRef = React.useRef<HTMLSpanElement>(null);
  const portalSettings = usePortalSettings(trigger == null ? sourceRef : triggerRef, isOpen);
  const progress = useSpring(isOpen ? 1 : 0, { from: isOpen ? 1 : 0 });
  const p = Math.max(0, Math.min(progress, 1.12));
  return (
    <BaseDialog.Root
      open={isOpen}
      disablePointerDismissal={!dismissOnOutsidePress}
      onOpenChange={(next, details) => {
        if (!next && !dismissOnEscape && details.reason === 'escape-key') {
          details.cancel();
          return;
        }
        changeOpen(next);
      }}
      onOpenChangeComplete={(next) => {
        if (!next) onAfterClose?.();
      }}
    >
      {trigger == null ? (
        <span ref={sourceRef} hidden aria-hidden="true" />
      ) : (
        <BaseDialog.Trigger
          ref={triggerRef}
          className={cn('mp-overlay-trigger', classNames?.trigger)}
          data-slot="dialog-trigger"
          data-mp-feedback-reduced={reducedMotion ? '' : undefined}
          {...feedbackKeyboard}
          style={cornerStyle(superellipse)}
          aria-label={triggerLabel}
        >
          {trigger}
        </BaseDialog.Trigger>
      )}
      <BaseDialog.Portal>
        <BaseDialog.Backdrop
          className={cn('mp-dialog-backdrop mp:fixed mp:inset-0 mp:z-[1000]', classNames?.backdrop)}
          data-slot="dialog-backdrop"
          data-mp-reduced-motion={reducedMotion || undefined}
        />
        <BaseDialog.Viewport
          className={cn(
            'mp-dialog-viewport mp:fixed mp:inset-0 mp:z-[1001] mp:grid mp:place-items-center mp:box-border mp:overflow-y-auto mp:p-5',
            classNames?.viewport,
          )}
          data-slot="dialog-viewport"
          onPointerDown={(event) => {
            if (dismissOnOutsidePress || event.target !== event.currentTarget || event.button !== 0) return;
            const viewport = event.currentTarget;
            const bounds = viewport.getBoundingClientRect();
            // Keep focus in the modal when its backdrop cannot dismiss it,
            // while allowing the viewport's scrollbar to be dragged.
            const x = event.clientX - bounds.left - viewport.clientLeft;
            const y = event.clientY - bounds.top - viewport.clientTop;
            if (x >= 0 && x < viewport.clientWidth && y >= 0 && y < viewport.clientHeight) {
              event.preventDefault();
            }
          }}
        >
          <BaseDialog.Popup
            className={cn(
              'mp-dialog-popup mp:w-[min(100%,470px)] mp:max-h-[min(680px,calc(100vh-40px))] mp:overflow-y-auto mp:p-6',
              classNames?.popup,
            )}
            data-slot="dialog-popup"
            dir={portalSettings.dir}
            finalFocus={returnFocusRef}
            style={{
              ...cornerStyle(superellipse),
              ...portalSettings.style,
              transform: `translateY(${(1 - p) * 12}px) scale(${0.96 + p * 0.04})`,
            }}
            data-mp-theme={portalSettings.theme}
            data-mp-reduced-motion={reducedMotion || undefined}
            data-mp-feedback-reduced={reducedMotion ? '' : undefined}
            {...feedbackKeyboard}
          >
            <div className={cn('mp-overlay-heading', classNames?.heading)} data-slot="dialog-heading">
              <BaseDialog.Title
                className={cn('mp-overlay-title', classNames?.title)}
                data-slot="dialog-title"
              >
                {title}
              </BaseDialog.Title>
              {showCloseButton && (
                <BaseDialog.Close
                  className={cn('mp-overlay-close', classNames?.close)}
                  data-slot="dialog-close"
                  aria-label={closeLabel}
                >
                  <Icon name="x" size={20} />
                </BaseDialog.Close>
              )}
            </div>
            {description && (
              <BaseDialog.Description
                className={cn(
                  'mp-dialog-description mp:mt-2 mp:mb-0 mp:mx-0 mp:text-muted-foreground mp:text-body mp:leading-copy',
                  classNames?.description,
                )}
                data-slot="dialog-description"
              >
                {description}
              </BaseDialog.Description>
            )}
            <OverlayBody className={cn('mp-dialog-content', classNames?.content)} slot="dialog-content">
              {children}
            </OverlayBody>
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
