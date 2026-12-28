'use client';

import * as React from 'react';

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

function TimelineEvent({
  event,
  expanded,
  onToggle,
}: {
  event: MorphicTimelineEvent;
  expanded: boolean;
  onToggle: () => void;
}) {
  const detailsId = React.useId();
  const hasDetails = event.details != null && typeof event.details !== 'boolean';
  return (
    <li className="mp-timeline__event" data-tone={event.tone ?? 'neutral'}>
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
            onClick={onToggle}
          >
            <span>{event.title}</span>
            <span className="mp-timeline__chevron" aria-hidden="true">
              {expanded ? '−' : '+'}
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
    </li>
  );
}

/** A chronological event list. Timestamps align and optional details expand in place. */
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
  const expanded = expandedIds ?? internal;
  return (
    <ol {...props} aria-label={label} className={['mp-timeline', className].filter(Boolean).join(' ')}>
      {events.map((event) => (
        <TimelineEvent
          key={event.id}
          event={event}
          expanded={expanded.includes(event.id)}
          onToggle={() => {
            const next = expanded.includes(event.id)
              ? expanded.filter((id) => id !== event.id)
              : [...expanded, event.id];
            if (expandedIds === undefined) setInternal(next);
            onExpandedChange?.(next);
          }}
        />
      ))}
    </ol>
  );
}
