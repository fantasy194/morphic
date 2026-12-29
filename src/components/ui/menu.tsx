'use client';

import * as React from 'react';
import { Icon } from '../../primitives/icon.js';
import { flushSync } from 'react-dom';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { fillet } from '../../core/index.js';
import { feedbackKeyboard } from '../../motion/feedback.js';
import { usePortalSettings } from '../../hooks/portal-settings.js';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { FilletPaint, JointPaint } from '../../primitives/joint-paint.js';
import { menuJoin } from '../../lib/geometry/menu-geometry.js';
import { superellipsePath } from '../../lib/geometry/superellipse.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { cn } from '../../lib/utils.js';

/** An action chosen from a menu. Values must be stable and unique. */
export interface MenuItem {
  value: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  /** Destructive actions use danger color without press deformation. */
  destructive?: boolean;
}

/** Classes for the trigger and the current portalled menu presentation. */
export interface MenuClassNames {
  trigger?: string;
  positioner?: string;
  popup?: string;
  item?: string;
  content?: string;
}

/** Pick one action. Context menus also respond to their owning row or target. */
export interface MenuProps {
  label: string;
  items: readonly MenuItem[];
  onSelect?: (value: string) => void;
  /** Use the contextual trigger and connected list instead of quick actions. */
  contextual?: boolean;
  /** Element that responds to context menu and Shift+F10. Defaults to the closest table row. */
  contextTargetRef?: React.RefObject<HTMLElement | null>;
  className?: string;
  classNames?: MenuClassNames;
}

type MenuViewProps = Pick<MenuProps, 'label' | 'items' | 'className' | 'classNames' | 'contextTargetRef'> & {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  select: (value: string) => void;
};

type CommandItemProps = Omit<
  React.ComponentPropsWithoutRef<typeof BaseMenu.Item>,
  'onClick' | 'disabled' | 'label'
> & {
  item: MenuItem;
  select: (value: string) => void;
};

const CommandItem = React.forwardRef<HTMLDivElement, CommandItemProps>(function CommandItem(
  { item, select, ...props },
  ref,
) {
  return (
    <BaseMenu.Item
      {...props}
      ref={ref}
      data-slot="menu-item"
      label={item.label}
      disabled={item.disabled}
      data-destructive={item.destructive || undefined}
      data-mp-feedback={item.destructive ? 'off' : undefined}
      onClick={() => select(item.value)}
    />
  );
});

/** A command menu with quick-action and contextual presentations. */
export function Menu(props: MenuProps) {
  return <MenuController key={props.contextual ? 'contextual' : 'quick'} {...props} />;
}

function MenuController({
  contextual = false,
  contextTargetRef,
  label,
  items,
  onSelect,
  className,
  classNames,
}: MenuProps) {
  const [open, setOpen] = React.useState(false);
  const keys = new Set<string>();
  for (const item of items) {
    if (!item.value.trim() || keys.has(item.value))
      throw new Error('Morphic requires non-empty, unique menu values.');
    keys.add(item.value);
  }
  const select = (value: string) => {
    const selected = items.find((item) => item.value === value);
    if (selected && !selected.disabled) onSelect?.(value);
  };
  const view = { label, items, className, classNames, open, setOpen, select, contextTargetRef };
  return contextual ? <ContextMenuView {...view} /> : <QuickMenuView {...view} />;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function PlusIcon({ progress }: { progress: number }) {
  return (
    <Icon
      name="plus"
      size={20}
      className="mp-plus-icon"
      style={{ transform: `rotate(${45 * progress}deg)` }}
    />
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
function QuickMenuView({ label, items, select, className, classNames, open, setOpen }: MenuViewProps) {
  const outlineId = 'mp-radial-outline-' + React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [exiting, setExiting] = React.useState(false);
  const [visibleFocus, setVisibleFocus] = React.useState(false);
  const { reducedMotion, radius: filletRadius, fusionBlur, superellipse } = useMotion();
  const actionsRef = React.useRef<BaseMenu.Root.Actions>(null);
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
  const radial = items.length <= 4 && canFan && !items.some((item) => item.destructive);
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

  const retracted = !open && exiting && progress.slice(0, actionCount).every((value) => value <= 0.001);
  useClientLayoutEffect(() => {
    if (!retracted) return;
    const finish = () => {
      setExiting(false);
      actionsRef.current?.unmount();
    };
    if (reducedMotion) return finish();
    // Leave one paint with all disks inside the trigger. A slow frame can
    // otherwise skip directly from a visible branch to an empty portal.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(finish);
    });
    return () => cancelAnimationFrame(frame);
  }, [retracted, reducedMotion]);

  const changeOpen = (next: boolean, details: BaseMenu.Root.ChangeEventDetails) => {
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
  const outlineLeft = Math.min(...disks.map((disk) => disk.x - disk.radius)) - 4;
  const outlineTop = Math.min(...disks.map((disk) => disk.y - disk.radius)) - 4;
  const outlineRight = Math.max(...disks.map((disk) => disk.x + disk.radius)) + 4;
  const outlineBottom = Math.max(...disks.map((disk) => disk.y + disk.radius)) + 4;

  return (
    <BaseMenu.Root open={open} onOpenChange={changeOpen} actionsRef={actionsRef} modal={false}>
      <BaseMenu.Trigger
        ref={triggerRef}
        className={cn(
          'mp-radial-trigger mp:inline-grid mp:place-items-center mp:flex-none mp:w-field mp:h-field mp:p-0 mp:border-0 mp:rounded-[50%] mp:bg-brand mp:text-brand-foreground',
          classNames?.trigger,
          className,
        )}
        data-slot="menu-trigger"
        data-mp-feedback-reduced={reducedMotion ? '' : undefined}
        {...feedbackKeyboard}
        aria-label={label}
        disabled={items.length === 0}
      >
        <PlusIcon progress={Math.max(0, Math.min(p0, 1))} />
      </BaseMenu.Trigger>
      <BaseMenu.Portal>
        {radial ? (
          <BaseMenu.Positioner
            positionMethod="fixed"
            className={cn('mp-radial-positioner mp:z-[1000] mp:pointer-events-none', classNames?.positioner)}
            data-slot="menu-positioner"
            dir={portalSettings.dir}
            side="top"
            align="start"
            sideOffset={-48}
            collisionPadding={8}
          >
            <BaseMenu.Popup
              ref={popupRef}
              className={cn(
                'mp-radial-popup mp:relative mp:w-[190px] mp:h-[190px] mp:max-w-[calc(100vw-16px)] mp:max-h-[calc(100vh-16px)] mp:outline-none mp:pointer-events-none mp:font-sans',
                classNames?.popup,
              )}
              data-slot="menu-popup"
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
                <defs>
                  <mask
                    id={outlineId}
                    maskUnits="userSpaceOnUse"
                    x={outlineLeft}
                    y={outlineTop}
                    width={outlineRight - outlineLeft}
                    height={outlineBottom - outlineTop}
                  >
                    <rect
                      x={outlineLeft}
                      y={outlineTop}
                      width={outlineRight - outlineLeft}
                      height={outlineBottom - outlineTop}
                      fill="white"
                    />
                    <g fill="black">
                      {bridges.map(({ key, bridge }) => (
                        <path key={key} d={bridge.d} />
                      ))}
                      {disks.map((disk) => (
                        <circle key={disk.key} cx={disk.x} cy={disk.y} r={disk.radius} />
                      ))}
                    </g>
                  </mask>
                </defs>
                <g
                  className="mp-radial-outline"
                  mask={`url(#${outlineId})`}
                  fill="none"
                  stroke="var(--mp-floating-outline, var(--mp-line))"
                  strokeWidth="calc(2 * var(--mp-stroke-width, 1px))"
                  strokeLinejoin="round"
                >
                  {bridges.map(({ key, bridge }) => (
                    <path key={key} d={bridge.d} />
                  ))}
                  {disks.map((disk) => (
                    <circle key={disk.key} cx={disk.x} cy={disk.y} r={disk.radius} />
                  ))}
                </g>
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
                  style={{ color: 'var(--mp-accent-ink)' }}
                  transform={`translate(${origin.x} ${origin.y}) rotate(${45 * Math.max(0, Math.min(p0, 1))})`}
                >
                  <Icon name="plus" x={-12} y={-12} size={24} strokeWidth={1.8} />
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
                  <CommandItem
                    ref={(node) => {
                      itemRefs.current[index] = node;
                    }}
                    key={item.value}
                    item={item}
                    select={select}
                    className={cn(
                      'mp-radial-item mp:absolute mp:grid mp:place-items-center mp:box-border mp:w-control mp:h-control mp:border-0 mp:rounded-[50%] mp:text-brand-foreground mp:bg-transparent mp:cursor-pointer mp:select-none',
                      classNames?.item,
                    )}
                    aria-label={item.label}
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
                  </CommandItem>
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
            </BaseMenu.Popup>
          </BaseMenu.Positioner>
        ) : (
          <BaseMenu.Positioner
            positionMethod="fixed"
            className={cn('mp-overlay-positioner', classNames?.positioner)}
            data-slot="menu-positioner"
            dir={portalSettings.dir}
            sideOffset={8}
            align="start"
            collisionPadding={8}
          >
            <BaseMenu.Popup
              className={cn(
                'mp-menu-popup mp:min-w-[175px] mp:max-w-[min(320px,calc(100vw-16px))] mp:max-h-[min(320px,var(--available-height,320px))] mp:p-1.5 mp:overflow-y-auto',
                classNames?.popup,
              )}
              data-slot="menu-popup"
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
                <CommandItem
                  key={item.value}
                  item={item}
                  select={select}
                  className={cn(
                    'mp-menu-item mp:flex mp:items-center mp:gap-2.5 mp:min-h-control mp:box-border mp:px-2.5 mp:py-2 mp:text-foreground mp:text-body mp:leading-[1.3] mp:outline-none mp:cursor-pointer mp:select-none',
                    classNames?.item,
                  )}
                >
                  {item.icon && (
                    <span className="mp-menu-item-icon" aria-hidden="true">
                      {item.icon}
                    </span>
                  )}
                  {item.label}
                </CommandItem>
              ))}
            </BaseMenu.Popup>
          </BaseMenu.Positioner>
        )}
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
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
  items: readonly MenuItem[];
  select: (id: string) => void;
  onAnchorHidden: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  rowAnchor: HTMLElement | null;
  returnTo: HTMLElement | null;
  classNames?: MenuClassNames;
}

/**
 * This child mounts only while the portal is present. A long table therefore
 * creates a spring and geometry observer for the open menu alone.
 */
function ContextPopup({
  open,
  label,
  items,
  select,
  onAnchorHidden,
  triggerRef,
  rowAnchor,
  returnTo,
  classNames,
}: ContextPopupProps) {
  const outlineId = 'mp-context-outline-' + React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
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
  const source =
    box && !rowAnchor
      ? { x: box.sourceX, y: box.sourceY, rx: box.sourceRadiusX, ry: box.sourceRadiusY }
      : null;
  const outlineLeft = Math.min(surfaceLeft, source ? source.x - source.rx : surfaceLeft) - 4;
  const outlineTop = Math.min(surfaceTop, source ? source.y - source.ry : surfaceTop) - 4;
  const outlineRight = Math.max(surfaceLeft + surfaceWidth, source ? source.x + source.rx : 0) + 4;
  const outlineBottom = Math.max(surfaceTop + surfaceHeight, source ? source.y + source.ry : 0) + 4;
  return (
    <BaseMenu.Positioner
      positionMethod="fixed"
      ref={positionerRef}
      className={cn('mp-data-menu-positioner', classNames?.positioner)}
      data-slot="menu-positioner"
      dir={portalSettings.dir}
      anchor={rowAnchor ?? undefined}
      sideOffset={0}
      align="end"
      collisionPadding={8}
    >
      <BaseMenu.Popup
        ref={popupRef}
        className={cn('mp-data-menu-popup', classNames?.popup)}
        data-slot="menu-popup"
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
        {box && surfacePath && (
          <svg
            className="mp-data-menu-outline"
            viewBox={`0 0 ${box.popupWidth} ${box.popupHeight}`}
            aria-hidden="true"
          >
            <defs>
              <mask
                id={outlineId}
                maskUnits="userSpaceOnUse"
                x={outlineLeft}
                y={outlineTop}
                width={outlineRight - outlineLeft}
                height={outlineBottom - outlineTop}
              >
                <rect
                  x={outlineLeft}
                  y={outlineTop}
                  width={outlineRight - outlineLeft}
                  height={outlineBottom - outlineTop}
                  fill="white"
                />
                <g fill="black">
                  <path d={surfacePath} transform={`translate(${surfaceLeft} ${surfaceTop})`} />
                  {source && <ellipse cx={source.x} cy={source.y} rx={source.rx} ry={source.ry} />}
                  {seam && <path d={seam.d} />}
                </g>
              </mask>
            </defs>
            <g
              className="mp-data-menu-contour"
              mask={`url(#${outlineId})`}
              fill="none"
              stroke="var(--mp-floating-outline, var(--mp-line))"
              strokeWidth="calc(2 * var(--mp-stroke-width, 1px))"
              strokeLinejoin="round"
            >
              <path d={surfacePath} transform={`translate(${surfaceLeft} ${surfaceTop})`} />
              {source && <ellipse cx={source.x} cy={source.y} rx={source.rx} ry={source.ry} />}
              {seam && <path d={seam.d} />}
            </g>
          </svg>
        )}
        <div
          className={cn('mp-data-menu-items', classNames?.content)}
          data-slot="menu-content"
          style={{ opacity: contentOpacity, pointerEvents: open && contentOpacity > 0.9 ? 'auto' : 'none' }}
        >
          {items.map((action) => (
            <CommandItem
              key={action.value}
              item={action}
              select={select}
              className={cn('mp-data-menu-item', classNames?.item)}
            >
              {action.icon && (
                <span className="mp-menu-item-icon" aria-hidden="true">
                  {action.icon}
                </span>
              )}
              {action.label}
            </CommandItem>
          ))}
        </div>
      </BaseMenu.Popup>
    </BaseMenu.Positioner>
  );
}

/** A row action menu. Right-click and Shift+F10 also work on the owning row. */
function ContextMenuView({
  label,
  items,
  select,
  className,
  classNames,
  open,
  setOpen,
  contextTargetRef,
}: MenuViewProps) {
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

  useClientLayoutEffect(() => {
    const trigger = triggerRef.current;
    if (!trigger || !items.length) return;
    const canOpenFrom = (row: HTMLElement, target: EventTarget | null) => {
      if (!(target instanceof Element) || !row.contains(target)) return false;
      if (row.matches('tr') && target.closest('tr') !== row) return false;
      const interactive = target.closest(
        'button, input, textarea, select, a[href], [contenteditable]:not([contenteditable="false"]), [role="button"]',
      );
      return !interactive || interactive === trigger;
    };
    const openFromRow = (event: MouseEvent | KeyboardEvent) => {
      const row = event.currentTarget;
      if (!(row instanceof HTMLElement) || !canOpenFrom(row, event.target)) return;
      event.preventDefault();
      const target = event.target as Element;
      const anchor = trigger.contains(target)
        ? null
        : row.matches('tr')
          ? (target.closest<HTMLElement>('td, th') ?? row)
          : row;
      setRowAnchor(anchor);
      setReturnTo(document.activeElement instanceof HTMLElement ? document.activeElement : null);
      if (!anchor) trigger.focus({ preventScroll: true });
      setOpen(true);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') openFromRow(event);
    };
    let target: HTMLElement | null = null;
    let disposed = false;
    const attach = () => {
      if (disposed) return;
      target = contextTargetRef?.current ?? trigger.closest('tr');
      target?.addEventListener('contextmenu', openFromRow);
      target?.addEventListener('keydown', onKeyDown);
    };
    // A parent ref can be assigned after this child's layout effect. Resolve
    // it at the end of the same commit, before the first input or paint.
    if (contextTargetRef) queueMicrotask(attach);
    else attach();
    return () => {
      disposed = true;
      target?.removeEventListener('contextmenu', openFromRow);
      target?.removeEventListener('keydown', onKeyDown);
    };
  }, [items.length, contextTargetRef, contextTargetRef?.current]);

  return (
    <BaseMenu.Root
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
      <BaseMenu.Trigger
        ref={triggerRef}
        className={cn('mp-data-menu-trigger', classNames?.trigger, className)}
        data-slot="menu-trigger"
        data-row-anchor={rowAnchor ? '' : undefined}
        aria-label={label}
        disabled={items.length === 0}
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
        <Icon name="ellipsis" size={20} />
      </BaseMenu.Trigger>
      <BaseMenu.Portal role="region" aria-label={label}>
        <ContextPopup
          open={open}
          label={label}
          items={items}
          select={select}
          onAnchorHidden={closeForHiddenAnchor}
          triggerRef={triggerRef}
          rowAnchor={rowAnchor}
          returnTo={returnTo}
          classNames={classNames}
        />
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
