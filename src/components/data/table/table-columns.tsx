'use client';

import * as React from 'react';
import { feedbackKeyboard } from '../../../motion/feedback.js';
import { cornerStyle } from '../../../lib/geometry/corners.js';
import { useHeightSpring } from '../../../motion/height-spring.js';
import { JointPaint } from '../../../primitives/joint-paint.js';
import { useMotion, useSpring } from '../../../motion/provider.js';
import { Select } from '../../ui/select/select.js';
import { Icon } from '../../../primitives/icon.js';
import { Tooltip } from '../../ui/tooltip.js';
import { cn } from '../../../lib/utils.js';

export interface TableColumnControl {
  id: string;
  label: string;
  groupable?: boolean;
}

export interface TableColumnControlsProps {
  columns: readonly TableColumnControl[];
  groupBy: string | null;
  onReorder: (ids: string[]) => void;
  onGroupChange: (id: string | null) => void;
  language: 'en' | 'zh';
  tableRef: React.RefObject<HTMLTableElement | null>;
}

type Insertion = { kind: 'column'; ids: string[]; marker: string; side: 'left' | 'right' };
type Drop = Insertion | { kind: 'group' } | null;
type Anchor = { x: number; y: number };
type Zone = { left: number; right: number; top: number; bottom: number };
type PendingFocus = { signature: string; column: string; button: HTMLButtonElement };
type Drag = {
  id: string;
  label: string;
  pointerId: number;
  target: HTMLButtonElement;
  startX: number;
  startY: number;
  x: number;
  y: number;
  width: number;
  moved: boolean;
  drop: Drop;
  anchor: Anchor | null;
  zone: Zone | null;
};

const clamp = (number: number, min: number, max: number) => Math.max(min, Math.min(max, number));
const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

function sameOrder(first: readonly string[], second: readonly string[]) {
  return first.length === second.length && first.every((id, index) => id === second[index]);
}

function closestScrollable(element: HTMLElement | null): HTMLElement | null {
  for (let node = element?.parentElement; node; node = node.parentElement) {
    const overflow = node.ownerDocument.defaultView?.getComputedStyle(node).overflowX;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollWidth > node.clientWidth) return node;
  }
  return null;
}

function DragGrip() {
  return <Icon name="grip-vertical" size={16} />;
}

function Arrow({ direction }: { direction: 'left' | 'right' | 'up' | 'down' }) {
  const names = {
    left: 'chevron-left',
    right: 'chevron-right',
    up: 'chevron-up',
    down: 'chevron-down',
  } as const;
  return <Icon name={names[direction]} size={16} />;
}

function ColumnChevron({ open }: { open: boolean }) {
  const progress = clamp(useSpring(open ? 1 : 0, { from: 0 }), 0, 1);
  return (
    <span
      className="mp-table-column-chevron mp:block mp:flex-none"
      style={{ transform: `rotate(${progress * 180}deg)` }}
    >
      <Arrow direction="down" />
    </span>
  );
}

/** Only the reveal rerenders on each frame; the table and its rows stay still. */
function ColumnReveal({
  open,
  id,
  viewportRef,
  controlsRef,
  children,
}: {
  open: boolean;
  id: string;
  viewportRef: React.RefObject<HTMLDivElement | null>;
  controlsRef: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
}) {
  const [controlsHeight, setControlsHeight] = React.useState(0);
  const height = useHeightSpring(open ? controlsHeight : 0) ?? 0;
  const opacity = controlsHeight ? clamp((height / controlsHeight) * 1.5, 0, 1) : 0;

  useLayout(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const view = controls.ownerDocument.defaultView;
    const measure = () => {
      const next = controls.getBoundingClientRect().height;
      setControlsHeight((previous) => (Math.abs(previous - next) < 0.1 ? previous : next));
    };
    measure();
    const observer = view?.ResizeObserver ? new view.ResizeObserver(measure) : undefined;
    observer?.observe(controls);
    if (!observer) view?.addEventListener('resize', measure);
    const fonts = controls.ownerDocument.fonts;
    fonts?.addEventListener('loadingdone', measure);
    return () => {
      observer?.disconnect();
      if (!observer) view?.removeEventListener('resize', measure);
      fonts?.removeEventListener('loadingdone', measure);
    };
  }, [controlsRef]);

  return (
    <div
      ref={viewportRef}
      data-slot="table-column-viewport"
      className="mp-table-column-viewport"
      aria-hidden={!open}
      style={{ height, opacity, pointerEvents: open ? undefined : 'none' }}
    >
      <div
        id={id}
        ref={controlsRef}
        data-slot="table-column-controls"
        className="mp-table-column-controls mp:flex mp:items-center mp:flex-wrap mp:gap-[6px] mp:min-w-0 mp:pt-[6px]"
      >
        {children}
      </div>
    </div>
  );
}

/**
 * The parent owns the column order and grouping. Pointer and keyboard actions
 * request changes; the controls keep showing the props when a host refuses.
 */
export function useTableColumns({
  columns,
  groupBy,
  onReorder,
  onGroupChange,
  language,
  tableRef,
}: TableColumnControlsProps) {
  const motion = useMotion();
  const zoneRef = React.useRef<HTMLDivElement>(null);
  const controlsViewportRef = React.useRef<HTMLDivElement>(null);
  const controlsRef = React.useRef<HTMLDivElement>(null);
  const opener = React.useRef<HTMLElement | null>(null);
  const restoreFocus = React.useRef(false);
  const pendingFocus = React.useRef<PendingFocus | null>(null);
  const session = React.useRef<Drag | null>(null);
  const suppressClick = React.useRef(false);
  const frame = React.useRef<number | null>(null);
  const current = React.useRef({ columns, groupBy, onReorder, onGroupChange });
  current.current = { columns, groupBy, onReorder, onGroupChange };
  const [drag, setDrag] = React.useState<Drag | null>(null);
  const [open, setOpen] = React.useState(false);
  const openRef = React.useRef(open);
  openRef.current = open;
  const [selectedId, setSelectedId] = React.useState(columns[0]?.id ?? '');
  const [announcement, setAnnouncement] = React.useState('');
  const suffix = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const instructionsId = 'mp-column-help-' + suffix;
  const controlsId = 'mp-column-controls-' + suffix;
  const chinese = language === 'zh';
  const order = columns.map((column) => column.id);
  const signature = JSON.stringify(order);
  const labelsSignature = JSON.stringify(columns.map(({ id, label, groupable }) => [id, label, groupable]));
  const prior = React.useRef({ signature, groupBy });
  const selected = columns.some((column) => column.id === selectedId) ? selectedId : (columns[0]?.id ?? '');
  const selectedIndex = order.indexOf(selected);
  const groupable = columns.filter((column) => column.groupable);
  const groupLabel = columns.find((column) => column.id === groupBy)?.label;
  const none = React.useMemo(() => {
    let id = '__mp_no_group__';
    while (columns.some((column) => column.id === id)) id += '_';
    return id;
  }, [signature]);
  const groupItems = React.useMemo(
    () => [
      { value: none, label: chinese ? '不分组' : 'No grouping' },
      ...columns.filter((column) => column.groupable).map(({ id, label }) => ({ value: id, label })),
    ],
    [labelsSignature, none, chinese],
  );
  const orderItems = React.useMemo(
    () => columns.map(({ id, label }) => ({ value: id, label })),
    [labelsSignature],
  );
  const glow = clamp(useSpring(drag?.moved && drag.drop ? 1 : 0, { from: 0 }), 0, 1);
  const emerge = clamp(useSpring(drag?.moved ? 1 : 0, { from: 0 }), 0, 1);
  const style = cornerStyle(motion.superellipse);

  React.useEffect(() => {
    const before = prior.current;
    if (before.signature !== signature) {
      setAnnouncement(
        chinese
          ? `列顺序：${columns.map((column) => column.label).join('、')}`
          : `Column order: ${columns.map((column) => column.label).join(', ')}`,
      );
    } else if (before.groupBy !== groupBy) {
      setAnnouncement(
        groupBy && groupLabel
          ? chinese
            ? `按${groupLabel}分组`
            : `Grouped by ${groupLabel}`
          : chinese
            ? '已取消分组'
            : 'Grouping cleared',
      );
    }
    prior.current = { signature, groupBy };
  }, [signature, groupBy, groupLabel, chinese]);

  const cancelFrame = React.useCallback(() => {
    if (frame.current !== null) {
      const view = tableRef.current?.ownerDocument.defaultView;
      view?.cancelAnimationFrame(frame.current);
      frame.current = null;
    }
  }, [tableRef]);

  const clear = React.useCallback(
    (cancelClick: boolean) => {
      const active = session.current;
      session.current = null;
      cancelFrame();
      setDrag(null);
      if (!active) return;
      if (cancelClick) suppressClick.current = true;
      if (active.target.hasPointerCapture(active.pointerId)) {
        try {
          active.target.releasePointerCapture(active.pointerId);
        } catch {
          // The user agent may have released the pointer on cancellation.
        }
      }
    },
    [cancelFrame],
  );

  React.useEffect(() => {
    const owner = tableRef.current?.ownerDocument;
    if (!owner) return;
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (session.current) {
        event.preventDefault();
        event.stopPropagation();
        clear(true);
      } else if (openRef.current && zoneRef.current?.contains(owner.activeElement)) {
        event.preventDefault();
        event.stopPropagation();
        restoreFocus.current = true;
        setOpen(false);
      }
    };
    const cancelOnBlur = () => {
      if (session.current) clear(true);
    };
    const cancelPendingFocus = (event: FocusEvent) => {
      const pending = pendingFocus.current;
      if (pending && event.target !== pending.button && event.target !== owner.body)
        pendingFocus.current = null;
    };
    owner.addEventListener('keydown', cancelOnEscape, true);
    owner.addEventListener('focusin', cancelPendingFocus, true);
    owner.defaultView?.addEventListener('blur', cancelOnBlur);
    return () => {
      owner.removeEventListener('keydown', cancelOnEscape, true);
      owner.removeEventListener('focusin', cancelPendingFocus, true);
      owner.defaultView?.removeEventListener('blur', cancelOnBlur);
      cancelFrame();
      session.current = null;
    };
  }, [cancelFrame, clear, tableRef]);

  React.useEffect(() => {
    if (session.current && !columns.some((column) => column.id === session.current?.id)) clear(true);
    if (openRef.current && columns.length < 2) {
      restoreFocus.current = true;
      setOpen(false);
    }
  }, [signature, clear]);

  useLayout(() => {
    const viewport = controlsViewportRef.current;
    if (open) {
      viewport?.removeAttribute('inert');
      controlsRef.current
        ?.querySelector<HTMLButtonElement>('.mp-select-trigger')
        ?.focus({ preventScroll: true });
    } else {
      // Move focus before hiding the animated contents from keyboard and AT.
      if (restoreFocus.current) {
        restoreFocus.current = false;
        if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
        else
          zoneRef.current
            ?.querySelector<HTMLButtonElement>('.mp-table-column-options')
            ?.focus({ preventScroll: true });
      }
      viewport?.setAttribute('inert', '');
    }
  }, [open]);

  useLayout(() => {
    const pending = pendingFocus.current;
    if (
      !pending ||
      pending.signature !== signature ||
      pending.column !== selected ||
      !pending.button.disabled
    )
      return;
    const owner = pending.button.ownerDocument;
    if (owner.activeElement === pending.button || owner.activeElement === owner.body) {
      controlsRef.current
        ?.querySelector<HTMLButtonElement>('.mp-select-trigger')
        ?.focus({ preventScroll: true });
    }
    pendingFocus.current = null;
  }, [signature, selected]);

  const moveOne = (direction: -1 | 1, button: HTMLButtonElement) => {
    const ids = current.current.columns.map((column) => column.id);
    const index = ids.indexOf(selected);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= ids.length) return;
    [ids[index], ids[next]] = [ids[next], ids[index]];
    pendingFocus.current =
      (next === 0 || next === ids.length - 1) && button.ownerDocument.activeElement === button
        ? { signature: JSON.stringify(ids), column: selected, button }
        : null;
    current.current.onReorder(ids);
  };

  const inspect = (active: Drag): Drag => {
    const table = tableRef.current;
    const zone = zoneRef.current?.getBoundingClientRect();
    const activeColumn = current.current.columns.find((column) => column.id === active.id);
    let anchor: Anchor | null = null;
    let nearZone: Zone | null = null;
    let drop: Drop = null;
    if (zone && activeColumn?.groupable) {
      // Track the nearest point on the group rail as the pointer approaches.
      // Measure from the pointer center, accounting for the 18px half-height
      // of the dragged surface as its nearest edge approaches the rail.
      const reach = 20 + motion.attraction * 40;
      const near =
        active.x >= zone.left - reach &&
        active.x <= zone.right + reach &&
        active.y >= zone.top - reach &&
        active.y <= zone.bottom + reach;
      if (near) {
        nearZone = { left: zone.left, right: zone.right, top: zone.top, bottom: zone.bottom };
        anchor = {
          x: clamp(active.x, zone.left + 6, zone.right - 6),
          y: clamp(active.y, zone.top + 6, zone.bottom - 6),
        };
        const snap = motion.attraction * 8;
        if (
          active.x >= zone.left - snap &&
          active.x <= zone.right + snap &&
          active.y >= zone.top - snap &&
          active.y <= zone.bottom + snap
        )
          drop = { kind: 'group' };
      }
    }
    if (!drop && table) {
      const headers = Array.from(
        table.querySelectorAll<HTMLTableCellElement>('th[data-mp-column-id]'),
      ).filter(
        (header) =>
          header.getAttribute('data-mp-column-id') !== active.id &&
          current.current.columns.some((column) => column.id === header.getAttribute('data-mp-column-id')),
      );
      const source = Array.from(table.querySelectorAll<HTMLTableCellElement>('th[data-mp-column-id]')).find(
        (header) => header.getAttribute('data-mp-column-id') === active.id,
      );
      const headerRect = source?.getBoundingClientRect();
      const tableRect = table.getBoundingClientRect();
      const scroll = closestScrollable(table)?.getBoundingClientRect();
      const left = Math.max(tableRect.left, scroll?.left ?? -Infinity);
      const right = Math.min(tableRect.right, scroll?.right ?? Infinity);
      if (
        headers.length &&
        headerRect &&
        active.x >= left &&
        active.x <= right &&
        active.y >= headerRect.top - 12 &&
        active.y <= headerRect.bottom + 12
      ) {
        const rtl = table.ownerDocument.defaultView?.getComputedStyle(table).direction === 'rtl';
        const sign = rtl ? -1 : 1;
        const ids = current.current.columns.map((column) => column.id);
        const otherIds = ids.filter((id) => id !== active.id);
        const measured = otherIds
          .map((id) => ({
            id,
            node: headers.find((header) => header.getAttribute('data-mp-column-id') === id),
          }))
          .filter((item): item is { id: string; node: HTMLTableCellElement } => Boolean(item.node));
        const found = measured.findIndex(({ node }) => {
          const rect = node.getBoundingClientRect();
          return sign * active.x < sign * (rect.left + rect.width / 2);
        });
        const insertionIndex = found < 0 ? measured.length : found;
        const ordered = [...otherIds];
        ordered.splice(insertionIndex, 0, active.id);
        if (!sameOrder(ids, ordered)) {
          const afterLast = insertionIndex === measured.length;
          const mark = measured[afterLast ? measured.length - 1 : insertionIndex];
          if (mark)
            drop = {
              kind: 'column',
              ids: ordered,
              marker: mark.id,
              side: afterLast ? (rtl ? 'left' : 'right') : rtl ? 'right' : 'left',
            };
        }
      }
    }
    return { ...active, anchor, zone: nearZone, drop };
  };

  const dragTo = (event: React.PointerEvent<HTMLButtonElement>) => {
    const active = session.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const moved =
      active.moved || Math.hypot(event.clientX - active.startX, event.clientY - active.startY) >= 5;
    const next = inspect({ ...active, x: event.clientX, y: event.clientY, moved });
    session.current = next;
    if (moved) {
      event.preventDefault();
      setDrag(next);
      const table = tableRef.current;
      const scroll = closestScrollable(table);
      const view = table?.ownerDocument.defaultView;
      const header = active.target.closest('th')?.getBoundingClientRect();
      const bounds = scroll?.getBoundingClientRect();
      const nearEdge =
        bounds &&
        header &&
        next.y >= header.top - 12 &&
        next.y <= header.bottom + 12 &&
        next.x >= bounds.left - 10 &&
        next.x <= bounds.right + 10 &&
        (next.x < bounds.left + 32 || next.x > bounds.right - 32);
      if (nearEdge && view && scroll && frame.current === null) {
        const tick = () => {
          frame.current = null;
          const latest = session.current;
          if (!latest?.moved) return;
          const box = scroll.getBoundingClientRect();
          const head = latest.target.closest('th')?.getBoundingClientRect();
          if (!head || latest.y < head.top - 12 || latest.y > head.bottom + 12) return;
          const direction =
            latest.x >= box.left - 10 && latest.x < box.left + 32
              ? -1
              : latest.x <= box.right + 10 && latest.x > box.right - 32
                ? 1
                : 0;
          if (!direction) return;
          const before = scroll.scrollLeft;
          scroll.scrollLeft += direction * 9;
          if (before === scroll.scrollLeft) return;
          const refreshed = inspect(latest);
          session.current = refreshed;
          setDrag(refreshed);
          frame.current = view.requestAnimationFrame(tick);
        };
        frame.current = view.requestAnimationFrame(tick);
      } else if (!nearEdge) {
        cancelFrame();
      }
    }
  };

  const start = (event: React.PointerEvent<HTMLButtonElement>, column: TableColumnControl) => {
    event.stopPropagation();
    if (!event.isPrimary || event.button !== 0 || session.current) return;
    suppressClick.current = false;
    const th = event.currentTarget.closest('th');
    const active: Drag = {
      id: column.id,
      label: column.label,
      pointerId: event.pointerId,
      target: event.currentTarget,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      width: clamp(th?.getBoundingClientRect().width ?? 120, 88, 180),
      moved: false,
      drop: null,
      anchor: null,
      zone: null,
    };
    session.current = active;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic pointer events cannot capture; a real pointer can.
    }
  };

  const end = (event: React.PointerEvent<HTMLButtonElement>) => {
    const active = session.current;
    if (!active || active.pointerId !== event.pointerId) return;
    event.stopPropagation();
    if (!active.moved) {
      clear(false);
      return;
    }
    const final = inspect({ ...active, x: event.clientX, y: event.clientY });
    clear(true);
    if (final.drop?.kind === 'column') current.current.onReorder(final.drop.ids);
    else if (final.drop?.kind === 'group') current.current.onGroupChange(final.id);
  };

  const header = (
    id: string,
    content: React.ReactNode,
    props: React.ThHTMLAttributes<HTMLTableCellElement> = {},
  ): React.ReactNode => {
    const column = columns.find((item) => item.id === id);
    if (!column) return null;
    const mark = drag?.drop?.kind === 'column' && drag.drop.marker === id ? drag.drop.side : undefined;
    return (
      <th
        data-slot="table-head"
        {...props}
        scope={props.scope ?? 'col'}
        key={id}
        data-mp-column-id={id}
        data-mp-column-dragging={drag?.id === id ? '' : undefined}
        data-mp-reduced-motion={motion.reducedMotion ? '' : undefined}
        className={cn('mp-table-column-head mp:relative', props.className)}
      >
        <span
          aria-hidden="true"
          className="mp-table-column-marker"
          data-side={mark}
          style={{ transform: `scale(${mark ? 0.7 + glow * 0.3 : 0}, ${mark ? glow : 0})` }}
        />
        <div
          data-slot="table-column-inner"
          className="mp-table-column-inner mp:flex mp:items-center mp:justify-between mp:gap-[4px] mp:min-w-0"
        >
          {content}
          <Tooltip
            content={chinese ? `拖动或点击移动${column.label}列` : `Drag or click to move ${column.label}`}
          >
            <button
              type="button"
              {...feedbackKeyboard}
              data-slot="table-column-grip"
              className="mp-table-column-grip mp:relative mp:isolate mp:inline-grid mp:place-items-center mp:flex-none mp:w-[32px] mp:h-[34px] mp:p-0 mp:border-0 mp:bg-transparent mp:text-muted-foreground mp:cursor-grab mp:[touch-action:none]"
              aria-label={chinese ? `移动${column.label}列` : `Move ${column.label} column`}
              aria-describedby={instructionsId}
              aria-controls={columns.length > 1 ? controlsId : undefined}
              aria-expanded={columns.length > 1 ? open && selected === id : undefined}
              disabled={columns.length < 2 && !column.groupable}
              onPointerDown={(event) => start(event, column)}
              onPointerMove={dragTo}
              onPointerUp={end}
              onPointerCancel={(event) => {
                if (session.current?.pointerId === event.pointerId) clear(true);
              }}
              onLostPointerCapture={(event) => {
                if (session.current?.pointerId === event.pointerId) clear(true);
              }}
              onClick={(event) => {
                event.stopPropagation();
                if (suppressClick.current && event.detail > 0) {
                  suppressClick.current = false;
                  return;
                }
                suppressClick.current = false;
                if (columns.length < 2) {
                  zoneRef.current
                    ?.querySelector<HTMLButtonElement>('.mp-table-group-select .mp-select-trigger')
                    ?.click();
                  return;
                }
                setSelectedId(id);
                opener.current = event.currentTarget;
                setOpen(true);
                if (open)
                  controlsRef.current?.querySelector<HTMLButtonElement>('.mp-select-trigger')?.focus();
              }}
            >
              <DragGrip />
            </button>
          </Tooltip>
        </div>
      </th>
    );
  };

  const groupZone = (
    <div
      {...feedbackKeyboard}
      ref={zoneRef}
      data-slot="table-group-controls"
      className="mp-table-group-zone mp:relative mp:isolate mp:py-[6px] mp:px-[8px] mp:min-w-0 mp:text-foreground mp:font-control mp:text-[0.8rem]"
      data-mp-group-near={drag?.anchor ? '' : undefined}
      data-mp-group-preview={drag?.drop?.kind === 'group' ? '' : undefined}
      data-mp-reduced-motion={motion.reducedMotion ? '' : undefined}
      style={style}
    >
      <span className="mp-table-group-material" style={{ transform: `scaleX(${1 + glow * 0.008})` }} />
      <div className="mp-table-group-main mp:flex mp:items-center mp:flex-wrap mp:gap-[6px] mp:min-w-0">
        <span className="mp-table-group-label mp:flex-[1_1_140px] mp:text-muted-foreground">
          {groupBy && groupLabel ? (
            chinese ? (
              `按 ${groupLabel} 分组`
            ) : (
              `Grouped by ${groupLabel}`
            )
          ) : !groupable.length ? (
            chinese ? (
              '暂无可分组的列'
            ) : (
              'No columns to group'
            )
          ) : (
            <>
              <span className="mp-table-group-long">
                {chinese ? '拖动列标题到这里分组' : 'Drag a column here to group'}
              </span>
              <span className="mp-table-group-short">{chinese ? '拖列分组' : 'Drag to group'}</span>
            </>
          )}
        </span>
        <Select
          className="mp-table-group-select"
          size="compact"
          label={chinese ? '按列分组' : 'Group by column'}
          items={groupItems}
          value={groupBy ?? none}
          onValueChange={(value) => onGroupChange(value === none ? null : value)}
          disabled={!groupable.length}
        />
        <button
          type="button"
          data-slot="table-column-options"
          className="mp-table-column-options mp:inline-flex mp:items-center mp:gap-[6px]"
          aria-expanded={open}
          aria-controls={controlsId}
          aria-label={chinese ? '调整列顺序' : 'Reorder columns'}
          disabled={columns.length < 2}
          onClick={(event) => {
            if (open) {
              restoreFocus.current = true;
              setOpen(false);
            } else {
              opener.current = event.currentTarget;
              setOpen(true);
            }
          }}
        >
          <span className="mp-table-group-long">{chinese ? '调整列顺序' : 'Reorder columns'}</span>
          <span className="mp-table-group-short">{chinese ? '列顺序' : 'Columns'}</span>
          <ColumnChevron open={open} />
        </button>
      </div>
      <ColumnReveal open={open} id={controlsId} viewportRef={controlsViewportRef} controlsRef={controlsRef}>
        <Select
          className="mp-table-order-select"
          size="compact"
          label={chinese ? '要移动的列' : 'Column to move'}
          items={orderItems}
          value={selected}
          onValueChange={setSelectedId}
          disabled={columns.length < 2}
        />
        <Tooltip content={chinese ? '向前移动列' : 'Move column earlier'}>
          <button
            type="button"
            data-slot="table-column-move-earlier"
            className="mp-table-column-move"
            onClick={(event) => moveOne(-1, event.currentTarget)}
            disabled={selectedIndex <= 0}
            aria-label={chinese ? '向前移动列' : 'Move column earlier'}
          >
            <Arrow direction="left" />
          </button>
        </Tooltip>
        <Tooltip content={chinese ? '向后移动列' : 'Move column later'}>
          <button
            type="button"
            data-slot="table-column-move-later"
            className="mp-table-column-move"
            onClick={(event) => moveOne(1, event.currentTarget)}
            disabled={selectedIndex < 0 || selectedIndex >= columns.length - 1}
            aria-label={chinese ? '向后移动列' : 'Move column later'}
          >
            <Arrow direction="right" />
          </button>
        </Tooltip>
        <button
          type="button"
          data-slot="table-column-done"
          className="mp-table-column-done"
          onClick={() => {
            restoreFocus.current = true;
            setOpen(false);
          }}
        >
          {chinese ? '完成' : 'Done'}
        </button>
      </ColumnReveal>
      <span className="mp-table-sr mp:sr-only" id={instructionsId}>
        {chinese
          ? '拖动移动列。点击或按回车可打开列顺序控制。拖动时按 Escape 取消。'
          : 'Drag to move. Click or press Enter to open column order controls. Press Escape while dragging to cancel.'}
      </span>
      <span className="mp-table-sr mp:sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );

  let connector: React.ReactNode = null;
  const zone = drag?.zone;
  if (drag?.moved && zone) {
    const ghostTop = drag.y - 18;
    const ghostBottom = drag.y + 18;
    const from = ghostTop >= zone.bottom ? zone.bottom : ghostBottom <= zone.top ? ghostBottom : null;
    const to = ghostTop >= zone.bottom ? ghostTop : ghostBottom <= zone.top ? zone.top : null;
    const gap = from !== null && to !== null ? to - from : 0;
    const leftBound = Math.max(zone.left + 20, drag.x - drag.width / 2 + 20);
    const rightBound = Math.min(zone.right - 20, drag.x + drag.width / 2 - 20);
    const maxGap = clamp((motion.radius * 2 + 8) * motion.attraction, 0, 44);
    if (from !== null && to !== null && gap > 0 && gap < maxGap && leftBound <= rightBound) {
      // Parallel flat edges get two exact concave semicircles. Their tangents
      // match both surfaces, and the neck closes continuously as the gap grows.
      const center = clamp(drag.x, leftBound, rightBound);
      const radius = gap / 2;
      const neck = Math.max(0.25, (1 - gap / maxGap) * Math.min(12, motion.radius * 0.75));
      const half = radius + neck;
      const release = (gap / maxGap) ** 2;
      const cover = Math.min(16, Math.max(2, 3 * motion.fusionBlur * (0.16 + 0.3 * release) + 0.5));
      const padding = Math.ceil(motion.fusionBlur * 1.84 + 5);
      const x = padding;
      const y = padding;
      const width = half * 2 + padding * 2;
      const height = gap + padding * 2;
      const fmt = (n: number) => String(Number(n.toFixed(3)));
      const d = [
        `M${fmt(x)} ${fmt(y - cover)}`,
        `L${fmt(x)} ${fmt(y)}`,
        `A${fmt(radius)} ${fmt(radius)} 0 0 1 ${fmt(x)} ${fmt(y + gap)}`,
        `L${fmt(x)} ${fmt(y + gap + cover)}`,
        `L${fmt(x + 2 * half)} ${fmt(y + gap + cover)}`,
        `L${fmt(x + 2 * half)} ${fmt(y + gap)}`,
        `A${fmt(radius)} ${fmt(radius)} 0 0 1 ${fmt(x + 2 * half)} ${fmt(y)}`,
        `L${fmt(x + 2 * half)} ${fmt(y - cover)} Z`,
      ].join(' ');
      connector = (
        <svg
          aria-hidden="true"
          focusable="false"
          className="mp-table-drag-bridge"
          style={{ left: center - half - padding, top: from - padding, width, height }}
          viewBox={`0 0 ${width} ${height}`}
        >
          <JointPaint
            d={d}
            bounds={{ x, y: y - cover, width: half * 2, height: gap + cover * 2 }}
            fill="var(--mp-soft)"
            blur={motion.fusionBlur}
            release={release}
          />
        </svg>
      );
    }
  }
  const overlay = drag?.moved ? (
    <>
      {connector}
      <div
        aria-hidden="true"
        className="mp-table-drag-preview"
        style={{ ...style, left: drag.x - drag.width / 2, top: drag.y - 18, width: drag.width }}
      >
        <span className="mp-table-drag-surface" style={{ transform: `scale(${0.94 + emerge * 0.06})` }} />
        <span className="mp-table-drag-label">{drag.label}</span>
      </div>
    </>
  ) : null;

  return { groupZone, header, overlay };
}
