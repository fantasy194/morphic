'use client';

import { feedbackKeyboard } from './feedback.js';

import * as React from 'react';
import { ChatComposer, type ChatComposerProps } from './composer.js';
import { cornerStyle } from './corners.js';
import { createSpring, type SpringController } from './core/index.js';
import { useFormReset } from './form-state.js';
import { JointPaint } from './joint-paint.js';
import { useMotion } from './motion.js';
import { superellipsePath } from './superellipse.js';

/** A short action label and the text that action requests to insert. */
export interface ComposerSuggestion {
  /** Stable, unique within the group. */
  id: string;
  label: string;
  text: string;
  disabled?: boolean;
}

export interface AIComposerProps extends ChatComposerProps {
  suggestions: readonly ComposerSuggestion[];
  suggestionsLabel?: string;
  /** Called after the draft has accepted an insertion. */
  onSuggestionInsert?: (suggestion: ComposerSuggestion) => void;
  insertedMessage?: string;
  rejectedMessage?: string;
}

type Phase = 'travel' | 'requested' | 'merge' | 'return';
interface Flight {
  token: number;
  phase: Phase;
  suggestion: ComposerSuggestion;
  draft: string;
  next: string;
  caret: number;
  selectionStart: number;
  selectionEnd: number;
  source: { x: number; y: number; width: number; height: number };
  target: { x: number; y: number };
  size: { width: number; height: number };
  stopAt: number;
  radius: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const rounded = (value: number) => Number(value.toFixed(3));
const layoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

/**
 * Return the two circular fillets between a disk and the horizontal top edge
 * of the composer. The endpoints follow the real circle and line tangents.
 */
function lineJoint(cx: number, cy: number, disk: number, top: number, radius: number) {
  const gap = top - cy - disk;
  const dy = top - radius - cy;
  if (gap < -0.01 || gap >= radius * 2 || dy < 0) return null;
  const distance = disk + radius;
  const dx = Math.sqrt(Math.max(0, distance * distance - dy * dy));
  const ax = cx - (dx * disk) / distance;
  const ay = cy + (dy * disk) / distance;
  const bx = cx - dx;
  const right = cx + dx;
  const ex = cx + (dx * disk) / distance;
  const arc = `A ${rounded(radius)} ${rounded(radius)} 0 0 1`;
  return {
    path: `M ${rounded(ax)} ${rounded(ay)} ${arc} ${rounded(bx)} ${rounded(top)} H ${rounded(right)} ${arc} ${rounded(ex)} ${rounded(ay)} Z`,
    bounds: {
      x: bx - radius,
      y: ay - radius,
      width: right - bx + radius * 2,
      height: top - ay + radius * 2,
    },
    left: bx,
    width: right - bx,
  };
}

function SuggestionIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M12 3c.7 4.9 3.1 7.3 8 9-4.9 1.7-7.3 4.1-8 9-.7-4.9-3.1-7.3-8-9 4.9-1.7 7.3-4.1 8-9Z" />
    </svg>
  );
}

/**
 * A composer with suggestions that travel into the field. The moving visual is
 * separate from the textarea and is never used as the editable value.
 */
export const AIComposer = React.forwardRef<HTMLTextAreaElement, AIComposerProps>(function AIComposer(
  {
    suggestions,
    suggestionsLabel = 'Suggested prompts',
    onSuggestionInsert,
    insertedMessage = 'Suggestion inserted.',
    rejectedMessage = 'Suggestion was not inserted.',
    value,
    defaultValue = '',
    onValueChange,
    onCompositionStart,
    onCompositionEnd,
    onBlur,
    onKeyDown,
    onSelect,
    form,
    disabled = false,
    readOnly = false,
    maxLength,
    className,
    ...composerProps
  },
  forwardedRef,
) {
  const initial = React.useRef(defaultValue);
  const [uncontrolled, setUncontrolled] = React.useState(initial.current);
  const draft = value === undefined ? uncontrolled : value;
  const [flight, setFlightState] = React.useState<Flight | null>(null);
  const [progress, setProgress] = React.useState(0);
  const [announcement, setAnnouncement] = React.useState({ text: '', token: 0 });
  const rootRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const spring = React.useRef<SpringController | null>(null);
  const frame = React.useRef<number | null>(null);
  const token = React.useRef(0);
  const composing = React.useRef(false);
  const draftRef = React.useRef(draft);
  const flightRef = React.useRef<Flight | null>(null);
  const motion = useMotion();

  React.useImperativeHandle(forwardedRef, () => textareaRef.current as HTMLTextAreaElement, []);

  const setFlight = (next: Flight | null) => {
    flightRef.current = next;
    setFlightState(next);
  };

  const cancel = () => {
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
    token.current += 1;
    setFlight(null);
    spring.current?.set(0, { immediate: true });
  };

  layoutEffect(() => {
    const driver = createSpring(0);
    spring.current = driver;
    const unsubscribe = driver.subscribe(setProgress);
    return () => {
      unsubscribe();
      driver.destroy();
      spring.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, []);

  layoutEffect(() => {
    spring.current?.configure({ stiffness: motion.stiffness, damping: motion.damping });
  }, [motion.stiffness, motion.damping]);

  layoutEffect(() => {
    draftRef.current = draft;
    const current = flightRef.current;
    if (!current) return;
    if (disabled || readOnly) {
      cancel();
      return;
    }
    if (
      (current.phase === 'travel' && draft !== current.draft) ||
      (current.phase === 'requested' && draft !== current.draft && draft !== current.next) ||
      (current.phase === 'merge' && draft !== current.next)
    ) {
      cancel();
      return;
    }
    if (current.phase !== 'requested' || draft !== current.next) return;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    const textarea = textareaRef.current;
    if (textarea && document.activeElement === textarea && !composing.current) {
      textarea.setSelectionRange(current.caret, current.caret);
    }
    setAnnouncement({ text: insertedMessage, token: current.token });
    if (motion.reducedMotion) {
      cancel();
    } else {
      setFlight({ ...current, phase: 'merge' });
      spring.current?.set(1);
    }
    onSuggestionInsert?.(current.suggestion);
  }, [draft, disabled, readOnly, insertedMessage, motion.reducedMotion, onSuggestionInsert]);

  layoutEffect(() => {
    if ((disabled || readOnly) && flightRef.current) cancel();
  }, [disabled, readOnly]);

  layoutEffect(() => {
    const current = flightRef.current;
    if (!current || current.phase === 'merge') return;
    const suggestion = suggestions.find((item) => item.id === current.suggestion.id);
    if (!suggestion || suggestion.disabled || suggestion.text !== current.suggestion.text) cancel();
  }, [suggestions]);

  React.useEffect(() => {
    const current = flightRef.current;
    if (!current) return;
    if (current.phase === 'travel' && (motion.reducedMotion || progress >= current.stopAt - 0.008)) {
      const textarea = textareaRef.current;
      if (
        !textarea ||
        !textarea.isConnected ||
        document.activeElement !== textarea ||
        composing.current ||
        draftRef.current !== current.draft
      ) {
        cancel();
        return;
      }
      const requested: Flight = { ...current, phase: 'requested' };
      setFlight(requested);
      if (value === undefined) setUncontrolled(requested.next);
      onValueChange?.(requested.next);
      // Controlled inputs accept a change by rendering it back. A host that
      // keeps its previous value causes the material to return to its source.
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        const pending = flightRef.current;
        if (!pending || pending.token !== requested.token || pending.phase !== 'requested') return;
        if (draftRef.current === pending.next) return;
        setAnnouncement({ text: rejectedMessage, token: pending.token });
        if (motion.reducedMotion) cancel();
        else {
          setFlight({ ...pending, phase: 'return' });
          spring.current?.set(0);
        }
      });
    } else if (current.phase === 'merge' && progress >= 0.995) {
      cancel();
    } else if (current.phase === 'return' && progress <= 0.005) {
      cancel();
    }
  }, [progress, motion.reducedMotion, value, onValueChange, rejectedMessage]);

  // A viewport resize invalidates the original rectangles. Do not apply a
  // delayed insertion to a field that has moved while the visual was in flight.
  React.useEffect(() => {
    const abort = () => {
      if (flightRef.current) cancel();
    };
    const abortWhenHidden = () => {
      if (document.hidden) abort();
    };
    const root = rootRef.current;
    const control = root?.querySelector<HTMLElement>('.mp-composer__control');
    const observer =
      root && control && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            const current = flightRef.current;
            if (!current) return;
            const bounds = root.getBoundingClientRect();
            const input = control.getBoundingClientRect();
            if (
              Math.abs(bounds.width - current.size.width) > 0.5 ||
              Math.abs(input.top - bounds.top - current.target.y) > 0.5
            ) {
              cancel();
            }
          })
        : null;
    if (observer && root && control) {
      observer.observe(root);
      observer.observe(control);
    }
    window.addEventListener('resize', abort);
    window.addEventListener('blur', abort);
    document.addEventListener('visibilitychange', abortWhenHidden);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', abort);
      window.removeEventListener('blur', abort);
      document.removeEventListener('visibilitychange', abortWhenHidden);
    };
  }, []);

  useFormReset(
    rootRef,
    form,
    () => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      const previous = textarea.value;
      textarea.defaultValue = value === undefined ? initial.current : value;
      textarea.value = previous;
    },
    () => {
      cancel();
      setAnnouncement({ text: '', token: ++token.current });
      if (value === undefined) setUncontrolled(initial.current);
    },
  );

  const start = (suggestion: ComposerSuggestion, button: HTMLButtonElement) => {
    const root = rootRef.current;
    const textarea = textareaRef.current;
    const control = root?.querySelector<HTMLElement>('.mp-composer__control');
    if (
      !root ||
      !textarea ||
      !control ||
      disabled ||
      readOnly ||
      suggestion.disabled ||
      !suggestion.text ||
      composing.current
    )
      return;

    const current = draftRef.current;
    const startOffset = clamp(textarea.selectionStart, 0, current.length);
    const endOffset = clamp(textarea.selectionEnd, startOffset, current.length);
    const next = current.slice(0, startOffset) + suggestion.text + current.slice(endOffset);
    if (maxLength !== undefined && maxLength >= 0 && next.length > maxLength) {
      setAnnouncement({ text: rejectedMessage, token: ++token.current });
      return;
    }

    cancel();
    textarea.focus({ preventScroll: true });
    if (document.activeElement !== textarea) return;
    textarea.setSelectionRange(startOffset, endOffset);
    if (next === current) {
      textarea.setSelectionRange(startOffset + suggestion.text.length, startOffset + suggestion.text.length);
      return;
    }

    const containerBox = root.getBoundingClientRect();
    const sourceBox = button.getBoundingClientRect();
    const targetBox = control.getBoundingClientRect();
    const radius = clamp(sourceBox.height / 2, 1, 22);
    const source = {
      x: sourceBox.left - containerBox.left + sourceBox.width / 2,
      y: sourceBox.top - containerBox.top + sourceBox.height / 2,
      width: sourceBox.width,
      height: sourceBox.height,
    };
    // The send disk can separate after insertion. Land inside the straight
    // edge of the remaining field, including the width of the tangent arc.
    const fillet = Math.min(18, Math.max(4, motion.radius));
    const bodyWidth = Math.max(1, targetBox.width - 58);
    const margin = Math.min(bodyWidth / 2, Math.min(targetBox.height / 2, 28) + fillet * 2);
    const target = {
      x: clamp(
        source.x,
        targetBox.left - containerBox.left + margin,
        targetBox.left - containerBox.left + bodyWidth - margin,
      ),
      y: targetBox.top - containerBox.top,
    };
    const distance = Math.max(1, target.y - radius - source.y);
    const stopAt = clamp(1 - fillet / distance, 0.82, 0.97);
    const nextFlight: Flight = {
      token: ++token.current,
      phase: 'travel',
      suggestion,
      draft: current,
      next,
      caret: startOffset + suggestion.text.length,
      selectionStart: startOffset,
      selectionEnd: endOffset,
      source,
      target,
      size: { width: containerBox.width, height: containerBox.height },
      stopAt,
      radius,
    };
    setFlight(nextFlight);
    if (motion.reducedMotion) {
      // A frame is not needed for reduced motion. The same accepted-value
      // check used by an animated insertion still owns the semantic update.
      spring.current?.set(stopAt, { immediate: true });
    } else {
      spring.current?.set(stopAt);
    }
  };

  const q = clamp(progress, 0, 1);
  let paint: React.ReactNode = null;
  let label: React.ReactNode = null;
  if (flight && !motion.reducedMotion) {
    const t = clamp((q - 0.12) / 0.64, 0, 1);
    const compact = t * t * (3 - 2 * t);
    const width = flight.source.width + (flight.radius * 2 - flight.source.width) * compact;
    const height = flight.source.height;
    const x = flight.source.x + (flight.target.x - flight.source.x) * q;
    const y = flight.source.y + (flight.target.y - flight.radius - flight.source.y) * q;
    const exponent = motion.superellipse + (2 - motion.superellipse) * compact;
    const fillet = Math.min(18, Math.max(4, motion.radius));
    const joint = compact >= 0.999 ? lineJoint(x, y, flight.radius, flight.target.y, fillet) : null;
    const shape = superellipsePath(width, height, exponent, height / 2, height / 2);
    paint = (
      <svg
        className="mp-ai-composer__flight"
        viewBox={`0 0 ${flight.size.width} ${flight.size.height}`}
        style={{ width: flight.size.width, height: flight.size.height }}
        aria-hidden="true"
        data-mp-prompt-flight={flight.phase}
        data-mp-progress={rounded(q)}
      >
        {joint && (
          <>
            <JointPaint
              d={joint.path}
              bounds={joint.bounds}
              blur={motion.fusionBlur}
              className="mp-ai-composer__joint"
            />
            <rect
              x={joint.left}
              y={flight.target.y - 0.8}
              width={joint.width}
              height="2.5"
              className="mp-ai-composer__joint"
            />
          </>
        )}
        <path
          d={shape}
          transform={`translate(${rounded(x - width / 2)} ${rounded(y - height / 2)})`}
          className="mp-ai-composer__material"
        />
      </svg>
    );
    label = (
      <span
        className="mp-ai-composer__flight-label"
        aria-hidden="true"
        style={{
          left: x - width / 2,
          top: y - height / 2,
          width,
          height,
          opacity: 1 - compact,
        }}
      >
        <SuggestionIcon />
        <span className="mp-ai-composer__suggestion-text">{flight.suggestion.label}</span>
      </span>
    );
  }

  return (
    <div
      ref={rootRef}
      className={['mp-ai-composer', className].filter(Boolean).join(' ')}
      style={cornerStyle(motion.superellipse)}
      data-mp-feedback-reduced={motion.reducedMotion ? '' : undefined}
    >
      {suggestions.length > 0 && (
        <div
          {...feedbackKeyboard}
          className="mp-ai-composer__suggestions"
          role="group"
          aria-label={suggestionsLabel}
        >
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.id}
              type="button"
              className="mp-ai-composer__suggestion"
              data-mp-in-flight={
                flight?.suggestion.id === suggestion.id && !motion.reducedMotion ? '' : undefined
              }
              disabled={
                disabled ||
                readOnly ||
                suggestion.disabled ||
                !suggestion.text ||
                flight?.suggestion.id === suggestion.id
              }
              onClick={(event) => start(suggestion, event.currentTarget)}
            >
              <SuggestionIcon />
              <span className="mp-ai-composer__suggestion-text">{suggestion.label}</span>
            </button>
          ))}
        </div>
      )}
      <ChatComposer
        {...composerProps}
        ref={textareaRef}
        value={draft}
        onValueChange={(next) => {
          if (flightRef.current) cancel();
          if (value === undefined) setUncontrolled(next);
          onValueChange?.(next);
        }}
        onCompositionStart={(event) => {
          composing.current = true;
          if (flightRef.current) cancel();
          onCompositionStart?.(event);
        }}
        onCompositionEnd={(event) => {
          composing.current = false;
          onCompositionEnd?.(event);
        }}
        onBlur={(event) => {
          if (flightRef.current) cancel();
          onBlur?.(event);
        }}
        onSelect={(event) => {
          onSelect?.(event);
          const pending = flightRef.current;
          if (
            pending &&
            (pending.phase === 'travel' || pending.phase === 'requested') &&
            (event.currentTarget.selectionStart !== pending.selectionStart ||
              event.currentTarget.selectionEnd !== pending.selectionEnd)
          ) {
            cancel();
          }
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.defaultPrevented || !flightRef.current) return;
          if (event.key === 'Escape') {
            event.preventDefault();
            cancel();
          } else if (!['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) {
            cancel();
          }
        }}
        form={form}
        disabled={disabled}
        readOnly={readOnly}
        maxLength={maxLength}
      />
      {paint}
      {label}
      <span className="mp-ai-composer__announcement" role="status" aria-live="polite" aria-atomic="true">
        <span key={announcement.token}>{announcement.text}</span>
      </span>
    </div>
  );
});
