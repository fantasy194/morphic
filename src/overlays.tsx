'use client';

import * as React from 'react';
import { Menu } from '@base-ui/react/menu';
import { Popover } from '@base-ui/react/popover';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { fillet } from './core/index.js';
import { cornerStyle } from './corners.js';
import { FilletPaint, JointPaint } from './joint-paint.js';
import { useMotion, useSpring } from './motion.js';
import { feedbackKeyboard } from './feedback.js';
import { usePortalSettings } from './portal-settings.js';

/** A menu action. The label is always exposed to assistive technology. */
export interface LiquidMenuItem {
  value: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface LiquidMenuProps {
  label: string;
  items: LiquidMenuItem[];
  onSelect?: (value: string) => void;
  className?: string;
}

function PlusIcon({ progress }: { progress: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="mp-plus-icon"
      style={{ transform: `rotate(${45 * progress}deg)` }}
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

type Origin = {
  x: number;
  y: number;
  width: number;
  height: number;
  screenX: number;
  screenY: number;
  viewportWidth: number;
  viewportHeight: number;
};
const useClientLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

function fanFitsViewport(trigger: HTMLElement, count: number): boolean {
  const rect = trigger.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const roomX = Math.max(centerX, window.innerWidth - centerX) - 30;
  const roomY = Math.max(centerY, window.innerHeight - centerY) - 30;
  // The middle pair in a four-item fan needs a little more separation.
  const minimum = count === 4 ? 123 : count === 1 || count === 3 ? 69 : 48;
  return Math.min(roomX, roomY) >= minimum;
}

/**
 * A compact radial action menu. Up to four actions emerge from the trigger.
 * Larger sets use a readable list instead of shrinking interactive targets.
 */
export function LiquidMenu({ label, items, onSelect, className }: LiquidMenuProps) {
  const [open, setOpen] = React.useState(false);
  const [exiting, setExiting] = React.useState(false);
  const [visibleFocus, setVisibleFocus] = React.useState(false);
  const { reducedMotion, radius: filletRadius, fusionBlur, superellipse } = useMotion();
  const actionsRef = React.useRef<Menu.Root.Actions>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popupRef = React.useRef<HTMLDivElement>(null);
  const portalSettings = usePortalSettings(triggerRef, open);
  const itemRefs = React.useRef<Array<HTMLElement | null>>([]);
  const captionRef = React.useRef<HTMLSpanElement>(null);
  const [activeItem, setActiveItem] = React.useState<number | null>(null);
  const [captionPosition, setCaptionPosition] = React.useState<{ x: number; y: number } | null>(null);
  const [origin, setOrigin] = React.useState<Origin>({
    x: 24,
    y: 166,
    width: 190,
    height: 190,
    screenX: 24,
    screenY: 166,
    viewportWidth: 1280,
    viewportHeight: 800,
  });
  const [canFan, setCanFan] = React.useState(true);
  const radial = items.length <= 4 && canFan;
  const radialOpen = open && radial;
  const actionCount = Math.min(items.length, 4);
  const immediate = reducedMotion || (open && visibleFocus) || (!open && !exiting);

  // Keep a fixed number of hooks while staggering the outward and inward paths.
  // Keyboard focus shows the settled controls immediately so focus remains clear.
  const p0 = useSpring(open ? 1 : 0, {
    from: 0,
    immediate,
    delay: radialOpen ? 0 : exiting ? Math.max(0, actionCount - 1) * 24 : 0,
  });
  const p1 = useSpring(radialOpen && actionCount > 1 ? 1 : 0, {
    from: 0,
    immediate,
    delay: radialOpen ? 30 : exiting ? Math.max(0, actionCount - 2) * 24 : 0,
  });
  const p2 = useSpring(radialOpen && actionCount > 2 ? 1 : 0, {
    from: 0,
    immediate,
    delay: radialOpen ? 60 : exiting ? Math.max(0, actionCount - 3) * 24 : 0,
  });
  const p3 = useSpring(radialOpen && actionCount > 3 ? 1 : 0, {
    from: 0,
    immediate,
    delay: radialOpen ? 90 : 0,
  });
  const progress = [p0, p1, p2, p3];

  React.useEffect(() => {
    if (!open && exiting && progress.slice(0, actionCount).every((value) => value <= 0.001)) {
      // At this point every moving disk is visually inside the source disk.
      setExiting(false);
      actionsRef.current?.unmount();
    }
  }, [open, exiting, actionCount, p0, p1, p2, p3]);

  const changeOpen = (next: boolean, details: Menu.Root.ChangeEventDetails) => {
    if (!next && radial && !reducedMotion) {
      details.preventUnmountOnClose();
      setExiting(true);
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && popupRef.current?.contains(focused)) {
        if (
          details.reason === 'escape-key' ||
          details.reason === 'item-press' ||
          details.reason === 'trigger-press'
        ) {
          triggerRef.current?.focus({ preventScroll: true });
        } else {
          focused.blur();
        }
      }
    } else if (next) {
      if (items.length <= 4 && triggerRef.current)
        setCanFan(fanFitsViewport(triggerRef.current, items.length));
      setExiting(false);
    }
    if (!next) {
      setVisibleFocus(false);
      setActiveItem(null);
      setCaptionPosition(null);
    }
    setOpen(next);
  };

  useClientLayoutEffect(() => {
    if (!open || !radial) return;
    if (triggerRef.current && !fanFitsViewport(triggerRef.current, items.length)) {
      setCanFan(false);
      return;
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const trigger = triggerRef.current?.getBoundingClientRect();
      const popup = popupRef.current?.getBoundingClientRect();
      if (!trigger || !popup || !popup.width || !popup.height) return;
      const next = {
        x: trigger.left + trigger.width / 2 - popup.left,
        y: trigger.top + trigger.height / 2 - popup.top,
        width: popup.width,
        height: popup.height,
        screenX: trigger.left + trigger.width / 2,
        screenY: trigger.top + trigger.height / 2,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
      };
      setOrigin((previous) =>
        Object.keys(next).every(
          (key) => Math.abs(previous[key as keyof Origin] - next[key as keyof Origin]) < 0.25,
        )
          ? previous
          : next,
      );
    };
    const scheduleMeasure = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    // Floating positioning is calculated after mount; sample once more next frame.
    measure();
    scheduleMeasure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure);
    if (popupRef.current) observer?.observe(popupRef.current);
    if (triggerRef.current) observer?.observe(triggerRef.current);
    const onResize = () => {
      if (triggerRef.current && !fanFitsViewport(triggerRef.current, items.length)) setCanFan(false);
      scheduleMeasure();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', scheduleMeasure, true);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', scheduleMeasure, true);
    };
  }, [open, radial, items.length]);

  useClientLayoutEffect(() => {
    if (!open || !radial || activeItem === null || !popupRef.current || !captionRef.current) return;
    const target = itemRefs.current[activeItem];
    if (!target) return;
    const popup = popupRef.current.getBoundingClientRect();
    const anchor = target.getBoundingClientRect();
    const caption = captionRef.current.getBoundingClientRect();
    const centerX = anchor.left + anchor.width / 2;
    const centerY = anchor.top + anchor.height / 2;
    const gap = 8;
    const candidates = [
      { x: centerX - caption.width / 2, y: anchor.top - caption.height - gap },
      { x: centerX - caption.width / 2, y: anchor.bottom + gap },
      { x: anchor.right + gap, y: centerY - caption.height / 2 },
      { x: anchor.left - caption.width - gap, y: centerY - caption.height / 2 },
      { x: anchor.right + gap, y: anchor.top - caption.height - gap },
      { x: anchor.left - caption.width - gap, y: anchor.top - caption.height - gap },
      { x: anchor.right + gap, y: anchor.bottom + gap },
      { x: anchor.left - caption.width - gap, y: anchor.bottom + gap },
    ];
    const occupied = [triggerRef.current, ...itemRefs.current.slice(0, actionCount)].flatMap((element) =>
      element ? [element.getBoundingClientRect()] : [],
    );
    const clamp = (number: number, max: number) => Math.max(8, Math.min(number, Math.max(8, max)));
    let best = { x: 8, y: 8, score: Infinity };
    for (const candidate of candidates) {
      const x = clamp(candidate.x, window.innerWidth - caption.width - 8);
      const y = clamp(candidate.y, window.innerHeight - caption.height - 8);
      const overlap = occupied.reduce((area, rect) => {
        const width = Math.max(0, Math.min(x + caption.width, rect.right + 4) - Math.max(x, rect.left - 4));
        const height = Math.max(0, Math.min(y + caption.height, rect.bottom + 4) - Math.max(y, rect.top - 4));
        return area + width * height;
      }, 0);
      const score =
        overlap * 1000 + Math.hypot(x + caption.width / 2 - centerX, y + caption.height / 2 - centerY);
      if (score < best.score) best = { x, y, score };
    }
    const next = { x: best.x - popup.left, y: best.y - popup.top };
    setCaptionPosition((previous) =>
      previous && Math.abs(previous.x - next.x) < 0.25 && Math.abs(previous.y - next.y) < 0.25
        ? previous
        : next,
    );
  }, [open, radial, activeItem, actionCount, origin, p0, p1, p2, p3, items[activeItem ?? -1]?.label]);

  const desiredRadius = actionCount === 4 ? 128 : 96;
  const requiredRoom = desiredRadius + 30;
  const leftRoom = origin.screenX;
  const rightRoom = origin.viewportWidth - origin.screenX;
  const topRoom = origin.screenY;
  const bottomRoom = origin.viewportHeight - origin.screenY;
  let rightward = origin.x <= origin.width / 2;
  let downward = origin.y <= origin.height / 2;
  if (rightward && rightRoom < requiredRoom && leftRoom > rightRoom) rightward = false;
  if (!rightward && leftRoom < requiredRoom && rightRoom > leftRoom) rightward = true;
  if (downward && bottomRoom < requiredRoom && topRoom > bottomRoom) downward = false;
  if (!downward && topRoom < requiredRoom && bottomRoom > topRoom) downward = true;
  const availableTravel = Math.max(
    0,
    Math.min(rightward ? rightRoom : leftRoom, downward ? bottomRoom : topRoom) - 30,
  );
  const radius = Math.min(desiredRadius, availableTravel);
  const maxProgress = radius > 0 ? Math.min(1.12, availableTravel / radius) : 0;
  const points = items.slice(0, 4).map((_, index) => {
    const angle = items.length === 1 ? Math.PI / 4 : ((index / (items.length - 1)) * Math.PI) / 2;
    const xSign = rightward ? 1 : -1;
    const ySign = downward ? 1 : -1;
    const t = Math.max(0, Math.min(progress[index], maxProgress));
    return {
      x: origin.x + xSign * radius * Math.sin(angle) * t,
      y: origin.y + ySign * radius * Math.cos(angle) * t,
      t,
    };
  });
  const disks = [
    { x: origin.x, y: origin.y, radius: 24, key: 'source', travel: 0 },
    ...points.map((point, index) => ({
      x: point.x,
      y: point.y,
      radius: 21,
      key: items[index].value,
      travel: point.t,
    })),
  ];
  // Adjacent branches can also meet during the stagger. Fillet every nearby
  // pair so their shared boundary remains smooth as the whole shape separates.
  const bridges = disks.flatMap((first, index) =>
    disks.slice(index + 1).flatMap((second) => {
      // The source releases each branch at its destination. Neighbouring
      // branches need only a small rounding at contact, so neither remains
      // linked after it settles even with a larger shared fillet radius.
      const release = Math.max(0, Math.min(1, (1 - second.travel) / 0.18));
      const smoothRelease = release * release * (3 - 2 * release);
      const pairRadius = index === 0 ? filletRadius * smoothRelease : Math.min(filletRadius, 4);
      const bridge = fillet(first.x, first.y, first.radius, second.x, second.y, second.radius, pairRadius);
      return bridge ? [{ key: `${index}-${second.key}`, bridge, first, second }] : [];
    }),
  );

  return (
    <Menu.Root open={open} onOpenChange={changeOpen} actionsRef={actionsRef} modal={false}>
      <Menu.Trigger
        ref={triggerRef}
        className={['mp-radial-trigger', className].filter(Boolean).join(' ')}
        data-mp-feedback-reduced={reducedMotion ? '' : undefined}
        {...feedbackKeyboard}
        aria-label={label}
        disabled={items.length === 0}
      >
        <PlusIcon progress={Math.max(0, Math.min(p0, 1))} />
      </Menu.Trigger>
      <Menu.Portal>
        {radial ? (
          <Menu.Positioner
            className="mp-radial-positioner"
            side="top"
            align="start"
            sideOffset={-48}
            collisionPadding={8}
          >
            <Menu.Popup
              ref={popupRef}
              className="mp-radial-popup"
              style={{ ...cornerStyle(superellipse), ...portalSettings.style }}
              data-mp-theme={portalSettings.theme}
              aria-label={label}
              aria-hidden={!open || undefined}
              inert={!open || undefined}
              data-mp-reduced-motion={reducedMotion || undefined}
              data-mp-feedback-reduced={reducedMotion ? '' : undefined}
              {...feedbackKeyboard}
              onFocusCapture={(event) => {
                if (event.target instanceof Element && event.target.matches(':focus-visible'))
                  setVisibleFocus(true);
              }}
              onBlurCapture={(event) => {
                feedbackKeyboard.onBlurCapture(event);
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setVisibleFocus(false);
              }}
            >
              <svg
                className="mp-radial-shapes"
                viewBox={`0 0 ${origin.width} ${origin.height}`}
                aria-hidden="true"
              >
                <g className="mp-radial-solid" fill="var(--mp-accent)">
                  {bridges.map(({ key, ...join }) => (
                    <FilletPaint key={key} {...join} blur={fusionBlur} />
                  ))}
                  {disks.map((disk) => (
                    <circle key={disk.key} cx={disk.x} cy={disk.y} r={disk.radius} />
                  ))}
                </g>
                <g
                  className="mp-radial-source-icon"
                  transform={`translate(${origin.x} ${origin.y}) rotate(${45 * Math.max(0, Math.min(p0, 1))})`}
                >
                  <path d="M0 -7v14M-7 0H7" />
                </g>
              </svg>
              {points.map((point, index) => {
                const item = items[index];
                const clearance = Math.min(
                  Math.max(Math.abs(point.x - origin.x), Math.abs(point.y - origin.y)) - 46,
                  ...points.flatMap((other, otherIndex) =>
                    otherIndex === index
                      ? []
                      : [Math.max(Math.abs(point.x - other.x), Math.abs(point.y - other.y)) - 44],
                  ),
                );
                const iconOpacity = Math.max(0, Math.min(1, clearance / 2));
                return (
                  <Menu.Item
                    ref={(node) => {
                      itemRefs.current[index] = node;
                    }}
                    key={item.value}
                    className="mp-radial-item"
                    label={item.label}
                    aria-label={item.label}
                    disabled={item.disabled}
                    onClick={() => onSelect?.(item.value)}
                    onFocus={() => setActiveItem(index)}
                    onBlur={() => setActiveItem(null)}
                    onMouseEnter={() => setActiveItem(index)}
                    onMouseLeave={(event) => {
                      if (!event.currentTarget.matches(':focus-visible')) setActiveItem(null);
                    }}
                    style={{
                      left: point.x,
                      top: point.y,
                      opacity: iconOpacity * (item.disabled ? 0.4 : 1),
                      pointerEvents: open && !item.disabled && iconOpacity >= 1 ? 'auto' : 'none',
                    }}
                  >
                    {item.icon ?? (
                      <span className="mp-radial-initial" aria-hidden="true">
                        {Array.from(item.label.trim())[0]?.toUpperCase()}
                      </span>
                    )}
                  </Menu.Item>
                );
              })}
              {activeItem !== null && items[activeItem] && (
                <span
                  ref={captionRef}
                  className="mp-radial-caption"
                  aria-hidden="true"
                  style={{
                    left: captionPosition?.x ?? 0,
                    top: captionPosition?.y ?? 0,
                    visibility: captionPosition ? 'visible' : 'hidden',
                  }}
                >
                  {items[activeItem].label}
                </span>
              )}
            </Menu.Popup>
          </Menu.Positioner>
        ) : (
          <Menu.Positioner
            className="mp-overlay-positioner"
            sideOffset={8}
            align="start"
            collisionPadding={8}
          >
            <Menu.Popup
              className="mp-menu-popup"
              aria-label={label}
              style={{
                ...cornerStyle(superellipse),
                ...portalSettings.style,
                transform: `scale(${0.94 + Math.max(0, Math.min(p0, 1.12)) * 0.06})`,
              }}
              data-mp-theme={portalSettings.theme}
              data-mp-reduced-motion={reducedMotion || undefined}
              data-mp-feedback-reduced={reducedMotion ? '' : undefined}
              {...feedbackKeyboard}
            >
              {items.map((item) => (
                <Menu.Item
                  key={item.value}
                  className="mp-menu-item"
                  disabled={item.disabled}
                  onClick={() => onSelect?.(item.value)}
                >
                  {item.icon && <span className="mp-menu-item-icon">{item.icon}</span>}
                  {item.label}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        )}
      </Menu.Portal>
    </Menu.Root>
  );
}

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

export interface MorphingPopoverProps {
  trigger: React.ReactNode;
  /** Accessible name for an icon-only trigger. */
  triggerLabel?: string;
  /** Preferred alignment along the trigger. The popup can shift to remain on screen. */
  align?: 'start' | 'center' | 'end';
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
  }, [isOpen, align]);

  const surfaceStyle: React.CSSProperties = anchorBox
    ? {
        left: anchorBox.x * (1 - p),
        top: anchorBox.y * (1 - p),
        width: anchorBox.width + (anchorBox.popupWidth - anchorBox.width) * p,
        height: anchorBox.height + (anchorBox.popupHeight - anchorBox.height) * p,
      }
    : { visibility: reducedMotion || p >= 1 ? 'visible' : 'hidden' };
  const contentOpacity = Math.max(0, Math.min(1, (p - 0.9) / 0.1));
  const seams: string[] = [];
  let seamBand = '';
  if (anchorBox && (anchorBox.side === 'top' || anchorBox.side === 'bottom')) {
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
    <Popover.Root open={isOpen} onOpenChange={changeOpen}>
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
          className="mp-overlay-positioner"
          sideOffset={0}
          align={align}
          collisionPadding={8}
        >
          <Popover.Popup
            ref={popupRef}
            className="mp-popover-popup"
            style={{ ...cornerStyle(superellipse), ...portalSettings.style }}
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
              <div className="mp-popover-content">{children}</div>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

export interface DialogProps {
  trigger: React.ReactNode;
  /** Accessible name for an icon-only trigger. */
  triggerLabel?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  closeLabel?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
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
}: DialogProps) {
  const [isOpen, changeOpen] = useControllableOpen(open, defaultOpen, onOpenChange);
  const { reducedMotion, superellipse } = useMotion();
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const portalSettings = usePortalSettings(triggerRef, isOpen);
  const progress = useSpring(isOpen ? 1 : 0, { from: isOpen ? 1 : 0 });
  const p = Math.max(0, Math.min(progress, 1.12));
  return (
    <BaseDialog.Root open={isOpen} onOpenChange={changeOpen}>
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
      <BaseDialog.Portal>
        <BaseDialog.Backdrop
          className="mp-dialog-backdrop"
          data-mp-reduced-motion={reducedMotion || undefined}
        />
        <BaseDialog.Viewport className="mp-dialog-viewport">
          <BaseDialog.Popup
            className="mp-dialog-popup"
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
              <BaseDialog.Close className="mp-overlay-close" aria-label={closeLabel}>
                <CloseIcon />
              </BaseDialog.Close>
            </div>
            {description && (
              <BaseDialog.Description className="mp-dialog-description">{description}</BaseDialog.Description>
            )}
            <div className="mp-dialog-content">{children}</div>
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}
