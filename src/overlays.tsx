'use client';

import * as React from 'react';
import { Popover } from '@base-ui/react/popover';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { cornerStyle } from './corners.js';
import { JointPaint } from './joint-paint.js';
import { useMotion, useSpring } from './motion.js';
import { feedbackKeyboard } from './feedback.js';
import { usePortalSettings } from './portal-settings.js';
import { useIntrinsicHeight } from './height-spring.js';
import { useSheetWidth } from './sheet-width.js';
import { Menu as MorphicMenu, type MenuItem, type MenuProps } from './menu.js';

/** A menu action. The label is always exposed to assistive technology. */
export interface LiquidMenuItem extends MenuItem {}

export interface LiquidMenuProps extends Omit<MenuProps, 'contextual' | 'contextTargetRef' | 'items'> {
  items: LiquidMenuItem[];
}

/** A compact quick-action menu. */
export function LiquidMenu(props: LiquidMenuProps) {
  return <MorphicMenu {...props} />;
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

const useClientLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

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

function OverlayBody({ className, children }: { className: string; children: React.ReactNode }) {
  const { ref, viewport, revealFocus } = useIntrinsicHeight();
  return (
    <div className={className} ref={viewport} onFocusCapture={revealFocus}>
      <div className="mp-overlay-layout" ref={ref}>
        {children}
      </div>
    </div>
  );
}

export interface MorphingPopoverProps {
  trigger: React.ReactNode;
  /** Accessible name for an icon-only trigger. */
  triggerLabel?: string;
  /** Preferred alignment along the trigger. The popup can shift to remain on screen. */
  align?: 'start' | 'center' | 'end';
  /** Preferred side. The panel flips when the viewport runs out of space. */
  side?: 'top' | 'bottom';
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
}

interface PopoverAnchorBox {
  x: number;
  y: number;
  width: number;
  height: number;
  popupWidth: number;
  popupHeight: number;
  side: string;
}

/** A non-modal surface that grows from its trigger. */
export function MorphingPopover({
  trigger,
  triggerLabel,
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
}: MorphingPopoverProps) {
  const [isOpen, changeOpen] = useControllableOpen(open, defaultOpen, onOpenChange);
  const { reducedMotion, fusionBlur, superellipse } = useMotion();
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popupRef = React.useRef<HTMLDivElement>(null);
  const portalSettings = usePortalSettings(triggerRef, isOpen);
  const { width: sheetWidth, prepare } = useSheetWidth(triggerRef, isOpen && width === 'trigger');
  const offset = Number.isFinite(gap) ? Math.max(0, gap) : 0;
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
  const [visibleFocus, setVisibleFocus] = React.useState(false);
  // If a keyboard user enters the popup during its opening, make the whole
  // surface visible immediately so focus is never shown over empty space.
  const progress = useSpring(isOpen ? 1 : 0, { from: isOpen ? 1 : 0, immediate: isOpen && visibleFocus });
  const p = Math.max(0, Math.min(progress, 1.02));

  React.useEffect(() => {
    if (!isOpen) setVisibleFocus(false);
  }, [isOpen]);
  React.useEffect(() => {
    if (!isOpen && progress === 0) setAnchorBox(null);
  }, [isOpen, progress]);

  useClientLayoutEffect(() => {
    if (!isOpen) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const triggerElement = triggerRef.current;
      const popupElement = popupRef.current;
      if (!triggerElement || !popupElement) return;
      const triggerRect = triggerElement.getBoundingClientRect();
      const popupRect = popupElement.getBoundingClientRect();
      if (!triggerRect.width || !triggerRect.height || !popupRect.width || !popupRect.height) return;
      const side = popupElement.dataset.side;
      const style = getComputedStyle(popupElement);
      const anchorWidth = parseFloat(style.getPropertyValue('--anchor-width'));
      const anchorHeight = parseFloat(style.getPropertyValue('--anchor-height'));
      if (!anchorWidth || !anchorHeight) return;
      const width = Math.min(anchorWidth, popupRect.width);
      const height = Math.min(anchorHeight, popupRect.height);
      const clamp = (number: number, max: number) => Math.max(0, Math.min(number, max));
      const x =
        side === 'right'
          ? 0
          : side === 'left'
            ? popupRect.width - width
            : clamp(triggerRect.left - popupRect.left, popupRect.width - width);
      const y =
        side === 'bottom'
          ? 0
          : side === 'top'
            ? popupRect.height - height
            : clamp(triggerRect.top - popupRect.top, popupRect.height - height);
      const next = {
        x,
        y,
        width,
        height,
        popupWidth: popupRect.width,
        popupHeight: popupRect.height,
        side: side ?? 'bottom',
      };
      setAnchorBox((previous) =>
        previous &&
        previous.side === next.side &&
        (['x', 'y', 'width', 'height', 'popupWidth', 'popupHeight'] as const).every(
          (key) => Math.abs(previous[key] - next[key]) < 0.25,
        )
          ? previous
          : next,
      );
    };
    const scheduleMeasure = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    // Base UI may update the Positioner after mount or during collision checks.
    scheduleMeasure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure);
    if (triggerRef.current) observer?.observe(triggerRef.current);
    if (popupRef.current) observer?.observe(popupRef.current);
    window.addEventListener('resize', scheduleMeasure);
    window.addEventListener('scroll', scheduleMeasure, true);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [isOpen, align, side, offset, panelWidth, minimum]);

  const surfaceStyle: React.CSSProperties = anchorBox
    ? {
        left: anchorBox.x * (1 - p),
        top:
          anchorBox.side === 'top'
            ? 'calc(' + (1 - p) * 100 + '% - ' + (1 - p) * (anchorBox.height - offset) + 'px)'
            : (anchorBox.y - offset) * (1 - p),
        width: anchorBox.width + (anchorBox.popupWidth - anchorBox.width) * p,
        // Track the frame's actual height, even before ResizeObserver reports it.
        height: p === 1 ? '100%' : 'calc(' + p * 100 + '% + ' + (1 - p) * anchorBox.height + 'px)',
      }
    : { visibility: reducedMotion || p >= 1 ? 'visible' : 'hidden' };
  const contentOpacity = Math.max(0, Math.min(1, (p - 0.9) / 0.1));
  const seams: string[] = [];
  let seamBand = '';
  if (!offset && anchorBox && (anchorBox.side === 'top' || anchorBox.side === 'bottom')) {
    const surfaceLeft = anchorBox.x * (1 - p);
    const surfaceWidth = anchorBox.width + (anchorBox.popupWidth - anchorBox.width) * p;
    const edge = anchorBox.side === 'bottom' ? 0 : anchorBox.popupHeight;
    const sign = anchorBox.side === 'bottom' ? -1 : 1;
    const rise = Math.min(10, anchorBox.height / 4);
    const left = Math.min(12, Math.max(0, anchorBox.x - surfaceLeft));
    const right = Math.min(12, Math.max(0, surfaceLeft + surfaceWidth - anchorBox.x - anchorBox.width));
    const inset = Math.min(12, anchorBox.width / 4);
    const bandWidth = Math.max(0, anchorBox.width - inset * 2);
    seamBand = `M${anchorBox.x + inset} ${edge - 1.5} h${bandWidth} v3 h-${bandWidth} Z`;
    if (left > 0.1)
      seams.push(
        `M${anchorBox.x} ${edge + sign * rise} Q${anchorBox.x} ${edge} ${anchorBox.x - left} ${edge} L${anchorBox.x + left} ${edge} Z`,
      );
    if (right > 0.1) {
      const x = anchorBox.x + anchorBox.width;
      seams.push(`M${x} ${edge + sign * rise} Q${x} ${edge} ${x + right} ${edge} L${x - right} ${edge} Z`);
    }
  }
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
        className="mp-overlay-trigger mp-popover-trigger"
        data-mp-feedback-reduced={reducedMotion ? '' : undefined}
        {...feedbackKeyboard}
        style={cornerStyle(superellipse)}
        aria-label={triggerLabel}
      >
        {trigger}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner
          positionMethod="fixed"
          className="mp-overlay-positioner"
          side={side}
          sideOffset={offset}
          align={align}
          collisionPadding={8}
        >
          <Popover.Popup
            ref={popupRef}
            className="mp-popover-popup"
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
            <span className="mp-popover-surface" aria-hidden="true" style={surfaceStyle} />
            {anchorBox && seamBand && (
              <svg
                className="mp-popover-seam"
                viewBox={`0 0 ${anchorBox.popupWidth} ${anchorBox.popupHeight}`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {seams.length > 0 && (
                  <JointPaint
                    d={seams.join(' ')}
                    bounds={{
                      x: anchorBox.x - 12,
                      y: anchorBox.side === 'top' ? anchorBox.popupHeight : -10,
                      width: anchorBox.width + 24,
                      height: 10,
                    }}
                    blur={fusionBlur}
                    release={Math.sin(Math.PI * p)}
                  />
                )}
                <path d={seamBand} />
              </svg>
            )}
            <div
              className="mp-popover-inner"
              style={{
                opacity: contentOpacity,
                pointerEvents: isOpen && contentOpacity > 0.9 ? 'auto' : 'none',
              }}
            >
              <div className="mp-overlay-heading">
                <Popover.Title className="mp-overlay-title">{title}</Popover.Title>
                <Popover.Close className="mp-overlay-close" aria-label={closeLabel}>
                  <CloseIcon />
                </Popover.Close>
              </div>
              <OverlayBody className="mp-popover-content">{children}</OverlayBody>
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
          className="mp-overlay-trigger"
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
          className="mp-dialog-backdrop"
          data-mp-reduced-motion={reducedMotion || undefined}
        />
        <BaseDialog.Viewport
          className="mp-dialog-viewport"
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
            className="mp-dialog-popup"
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
            <div className="mp-overlay-heading">
              <BaseDialog.Title className="mp-overlay-title">{title}</BaseDialog.Title>
              {showCloseButton && (
                <BaseDialog.Close className="mp-overlay-close" aria-label={closeLabel}>
                  <CloseIcon />
                </BaseDialog.Close>
              )}
            </div>
            {description && (
              <BaseDialog.Description className="mp-dialog-description">{description}</BaseDialog.Description>
            )}
            <OverlayBody className="mp-dialog-content">{children}</OverlayBody>
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
