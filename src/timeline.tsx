'use client';

import * as React from 'react';
import { Icon } from './icon.js';
import { useMotion, useSpring } from './motion.js';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

export interface MorphicTimelineEvent {
  /** Stable and unique, so an expanded or focused event survives list updates. */
  id: string;
  /** Visible time. Events remain in the order supplied by the host. */
  time: React.ReactNode;
  /** Machine-readable value for the time element, when available. */
  dateTime?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  status?: React.ReactNode;
  /** Decorative color only. Supply status text when the color conveys meaning. */
  tone?: 'neutral' | 'success' | 'error';
  /** Optional content expanded in place. */
  details?: React.ReactNode;
}

export interface MorphicTimelineProps extends Omit<React.ComponentPropsWithoutRef<'ol'>, 'children'> {
  label: string;
  events: readonly MorphicTimelineEvent[];
  expandedIds?: readonly string[];
  defaultExpandedIds?: readonly string[];
  onExpandedChange?: (ids: string[]) => void;
}

interface RowProps {
  event: MorphicTimelineEvent;
  expanded: boolean;
  onToggle: () => void;
}

function TimelineContents({
  event,
  expanded,
  onToggle,
  onHeadingPress,
  rowRef,
  shift = 0,
  reveal = 1,
}: RowProps & {
  onHeadingPress?: React.PointerEventHandler<HTMLButtonElement>;
  rowRef?: React.Ref<HTMLDivElement>;
  shift?: number;
  reveal?: number;
}) {
  const detailsId = React.useId();
  const hasDetails = event.details != null && typeof event.details !== 'boolean';
  return (
    <div
      ref={rowRef}
      className="mp-timeline__row"
      style={
        shift
          ? ({ transform: `translateY(${shift}px)`, '--mp-timeline-reveal': reveal } as React.CSSProperties)
          : undefined
      }
    >
      <time className="mp-timeline__time" dateTime={event.dateTime}>
        {event.time}
      </time>
      <span className="mp-timeline__rail" aria-hidden="true">
        <span />
      </span>
      <div className="mp-timeline__content">
        {hasDetails ? (
          <button
            type="button"
            className="mp-timeline__heading"
            aria-expanded={expanded}
            aria-controls={detailsId}
            onPointerDown={onHeadingPress}
            onClick={onToggle}
          >
            <span>{event.title}</span>
            <span className="mp-timeline__chevron" aria-hidden="true">
              <Icon name={expanded ? 'minus' : 'plus'} size={16} />
            </span>
          </button>
        ) : (
          <div className="mp-timeline__title">{event.title}</div>
        )}
        {event.status != null && <div className="mp-timeline__status">{event.status}</div>}
        {event.description != null && <div className="mp-timeline__description">{event.description}</div>}
        {hasDetails && (
          <div id={detailsId} className="mp-timeline__details" hidden={!expanded}>
            {event.details}
          </div>
        )}
      </div>
    </div>
  );
}

function StaticTimelineEvent(props: RowProps) {
  return (
    <li className="mp-timeline__event" data-tone={props.event.tone ?? 'neutral'}>
      <TimelineContents {...props} />
    </li>
  );
}

function AnimatedTimelineEvent({
  present,
  reducedMotion,
  onExit,
  ...props
}: RowProps & { present: boolean; reducedMotion: boolean; onExit: (id: string) => void }) {
  const row = React.useRef<HTMLDivElement>(null);
  const item = React.useRef<HTMLLIElement>(null);
  const [measured, setMeasured] = React.useState<number>();
  const [focused, setFocused] = React.useState(false);
  const [press, setPress] = React.useState<{ id: number; height: number }>();
  const [phase, setPhase] = React.useState<'entering' | 'stable' | 'exiting'>('entering');
  const heldHeight = present && !reducedMotion ? press?.height : undefined;
  const target = present ? (heldHeight ?? measured ?? 0) : 0;
  const height = useSpring(target, {
    from: 0,
    immediate:
      heldHeight !== undefined || measured === undefined || focused || (present && phase === 'stable'),
    precision: 0.04,
  });
  const ratio = measured ? clamp(height / measured) : 0;
  const settled = present && measured !== undefined && height === measured;

  // Freeze only while the entering title is pressed. Leave click targeting
  // to the browser so a drag away or a cancelled gesture never toggles it.
  useLayout(() => {
    if (!press) return;
    const view = item.current?.ownerDocument.defaultView;
    const release = () => setPress(undefined);
    if (!view || !present || reducedMotion) return release();
    const end = (event: PointerEvent) => {
      if (event.pointerId === press.id) release();
    };
    view.addEventListener('pointerup', end, true);
    view.addEventListener('pointercancel', end, true);
    view.addEventListener('blur', release);
    return () => {
      view.removeEventListener('pointerup', end, true);
      view.removeEventListener('pointercancel', end, true);
      view.removeEventListener('blur', release);
    };
  }, [press, present, reducedMotion]);

  useLayout(() => {
    const node = row.current;
    if (!node) return;
    const measure = () => setMeasured(node.offsetHeight);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(node);
    if (!observer) window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  useLayout(() => {
    const node = item.current;
    if (!node) return;
    if (!present && node.contains(document.activeElement)) {
      const heading = (candidate: Element) =>
        candidate.getAttribute('aria-hidden') === 'true'
          ? null
          : candidate.querySelector<HTMLButtonElement>('.mp-timeline__heading');
      let neighbor = node.nextElementSibling;
      while (neighbor && !heading(neighbor)) neighbor = neighbor.nextElementSibling;
      if (!neighbor) {
        neighbor = node.previousElementSibling;
        while (neighbor && !heading(neighbor)) neighbor = neighbor.previousElementSibling;
      }
      const next = neighbor && heading(neighbor);
      if (next) next.focus();
      else if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    }
    node.inert = !present;
  }, [present]);

  useLayout(() => setPhase(present ? 'entering' : 'exiting'), [present]);
  useLayout(() => {
    if (present && phase === 'entering' && measured !== undefined && height === measured) setPhase('stable');
  }, [height, measured, phase, present]);

  useLayout(() => {
    if (!present && height <= 0.04) onExit(props.event.id);
  }, [present, height, onExit, props.event.id]);

  return (
    <li
      ref={item}
      className="mp-timeline__event"
      data-tone={props.event.tone ?? 'neutral'}
      data-presence={present ? (phase === 'stable' ? 'entered' : 'entering') : 'exiting'}
      data-moving={settled ? undefined : ''}
      aria-hidden={present ? undefined : true}
      style={settled ? undefined : { height: Math.max(0, Math.min(height, measured ?? 0)) }}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <TimelineContents
        {...props}
        rowRef={row}
        onHeadingPress={(event) => {
          if (present && !settled && !press && event.isPrimary && event.button === 0)
            setPress({ id: event.pointerId, height });
        }}
        shift={settled ? 0 : (1 - ratio) * Math.min(24, (measured ?? 0) * 0.3)}
        reveal={settled ? 1 : clamp((ratio - 0.15) / 0.6)}
      />
    </li>
  );
}

interface DisplayedEvent {
  event: MorphicTimelineEvent;
  present: boolean;
  animated: boolean;
}

// Retain only dynamically prepended events for exit. Existing rows keep their
// keys, state and DOM identity, and re-adding an exiting key retargets its spring.
function reconcileEvents(
  previous: DisplayedEvent[],
  events: readonly MorphicTimelineEvent[],
  reduced: boolean,
) {
  const byId = new Map(previous.map((row) => [row.event.id, row]));
  const incoming = new Set(events.map((event) => event.id));
  const firstKnown = events.findIndex((event) => byId.has(event.id));
  const prefixEnd = firstKnown < 0 ? events.length : firstKnown;
  const next = events.map((event, index) => {
    const old = byId.get(event.id);
    return { event, present: true, animated: old?.animated ?? index < prefixEnd };
  });
  if (!reduced) {
    previous.forEach((row, index) => {
      if (!row.animated || incoming.has(row.event.id)) return;
      const successor = previous.slice(index + 1).find((candidate) => incoming.has(candidate.event.id));
      const at = successor
        ? next.findIndex((candidate) => candidate.event.id === successor.event.id)
        : next.length;
      next.splice(at < 0 ? next.length : at, 0, { ...row, present: false });
    });
  }
  if (
    next.length === previous.length &&
    next.every(
      (row, index) =>
        row.event === previous[index].event &&
        row.present === previous[index].present &&
        row.animated === previous[index].animated,
    )
  )
    return previous;
  return next;
}

/** A chronological event list. Prepended events unfold from the existing timeline. */
export function MorphicTimeline({
  label,
  events,
  expandedIds,
  defaultExpandedIds = [],
  onExpandedChange,
  className,
  ...props
}: MorphicTimelineProps) {
  const [internal, setInternal] = React.useState<readonly string[]>(defaultExpandedIds);
  const [rows, setRows] = React.useState<DisplayedEvent[]>(() =>
    events.map((event) => ({ event, present: true, animated: false })),
  );
  const { reducedMotion } = useMotion();
  const expanded = expandedIds ?? internal;
  useLayout(
    () => setRows((previous) => reconcileEvents(previous, events, reducedMotion)),
    [events, reducedMotion],
  );
  const finishExit = React.useCallback(
    (id: string) => setRows((previous) => previous.filter((row) => row.present || row.event.id !== id)),
    [],
  );
  return (
    <ol {...props} aria-label={label} className={['mp-timeline', className].filter(Boolean).join(' ')}>
      {rows.map(({ event, present, animated }) => {
        const rowProps: RowProps = {
          event,
          expanded: expanded.includes(event.id),
          onToggle: () => {
            const next = expanded.includes(event.id)
              ? expanded.filter((id) => id !== event.id)
              : [...expanded, event.id];
            if (expandedIds === undefined) setInternal(next);
            onExpandedChange?.(next);
          },
        };
        return animated ? (
          <AnimatedTimelineEvent
            key={event.id}
            {...rowProps}
            present={present}
            reducedMotion={reducedMotion}
            onExit={finishExit}
          />
        ) : (
          <StaticTimelineEvent key={event.id} {...rowProps} />
        );
      })}
    </ol>
  );
}
