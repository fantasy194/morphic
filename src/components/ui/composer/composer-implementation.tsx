'use client';

import { feedbackKeyboard } from '../../../motion/feedback.js';

import * as React from 'react';
import { Icon } from '../../../primitives/icon.js';
import type { ComposerProps, ComposerSuggestion } from './composer.js';
import { ComposerCore } from './composer-core.js';
import { cornerStyle } from '../../../lib/geometry/corners.js';
import { createSpring, type SpringController } from '../../../core/index.js';
import { JointPaint } from '../../../primitives/joint-paint.js';
import { useMotion } from '../../../motion/provider.js';
import { superellipsePath } from '../../../lib/geometry/superellipse.js';
import { cn } from '../../../lib/utils.js';
import { MaterialOutline } from '../../../primitives/material-outline.js';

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
  source: {
    x: number;
    y: number;
    width: number;
    height: number;
    labelWidth: number;
    labelHeight: number;
    fill: string;
    stroke: string;
    ink: string;
    iconInk: string;
    opacity: number;
  };
  target: { x: number; y: number };
  size: { width: number; height: number; scaleX: number; scaleY: number };
  stopAt: number;
  radius: number;
  fillet: number;
  approachGap: number;
}

interface ExitFlight {
  flight: Flight;
  progress: number;
  paint: { fill: string; stroke: string; ink: string; wash: string };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const rounded = (value: number) => Number(value.toFixed(3));
const layoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const noSuggestions: readonly ComposerSuggestion[] = [];

interface ComposerImplementationProps extends ComposerProps {
  /** Preserve the class placement of the older ChatComposer component. */
  legacyClassName?: boolean;
}

/**
 * Return the two circular fillets between a disk and the horizontal top edge
 * of the composer. The endpoints follow the real circle and line tangents.
 */
function lineJoint(cx: number, cy: number, disk: number, top: number, radius: number) {
  const gap = top - cy - disk;
  const dy = top - radius - cy;
  const distance = disk + radius;
  if (gap >= radius * 2 || gap <= -2 * disk || Math.abs(dy) >= distance) return null;
  const dx = Math.sqrt(Math.max(0, distance * distance - dy * dy));
  const ax = cx - (dx * disk) / distance;
  const ay = cy + (dy * disk) / distance;
  const bx = cx - dx;
  const right = cx + dx;
  const ex = cx + (dx * disk) / distance;
  const arc = `A ${rounded(radius)} ${rounded(radius)} 0 0 1`;
  const circleArc = `A ${rounded(disk)} ${rounded(disk)} 0 ${dy >= 0 ? 1 : 0} 1`;
  const reverseArc = `A ${rounded(radius)} ${rounded(radius)} 0 0 0`;
  // Continue the fill just inside the field. Its edge is hidden by matching
  // material, while the outside consists solely of tangent circular arcs.
  const inside = top + Math.max(2, radius * 0.18);
  return {
    path: `M ${rounded(ax)} ${rounded(ay)} ${arc} ${rounded(bx)} ${rounded(top)} V ${rounded(inside)} H ${rounded(right)} V ${rounded(top)} ${arc} ${rounded(ex)} ${rounded(ay)} Z`,
    outline: `M ${rounded(bx)} ${rounded(top)} ${reverseArc} ${rounded(ax)} ${rounded(ay)} ${circleArc} ${rounded(ex)} ${rounded(ay)} ${reverseArc} ${rounded(right)} ${rounded(top)}`,
    bounds: {
      x: bx - radius,
      y: ay - radius,
      width: right - bx + radius * 2,
      height: inside - ay + radius * 2,
    },
  };
}

function SuggestionIcon() {
  return <Icon name="sparkles" size={15} />;
}

/**
 * A native text composer. Optional suggestions travel into its existing field.
 * The moving visual is separate from the textarea and is never the editable value.
 */
export const ComposerImplementation = React.forwardRef<HTMLTextAreaElement, ComposerImplementationProps>(
  function ComposerImplementation(
    {
      suggestions: suggestionsProp,
      suggestionsLabel = 'Suggested prompts',
      appendSeparator = '',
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
      legacyClassName = false,
      ...composerProps
    },
    forwardedRef,
  ) {
    const suggestions = suggestionsProp ?? noSuggestions;
    const hasSuggestions = suggestions.length > 0;
    const initial = React.useRef(defaultValue);
    const [uncontrolled, setUncontrolled] = React.useState(initial.current);
    const draft = value === undefined ? uncontrolled : value;
    const [flight, setFlightState] = React.useState<Flight | null>(null);
    const [exits, setExits] = React.useState<ExitFlight[]>([]);
    const [progress, setProgress] = React.useState(0);
    const [announcement, setAnnouncement] = React.useState({ text: '', token: 0 });
    const rootRef = React.useRef<HTMLDivElement>(null);
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);
    const flightSvgRef = React.useRef<SVGSVGElement>(null);
    const spring = React.useRef<SpringController | null>(null);
    const frame = React.useRef<number | null>(null);
    const exitTimers = React.useRef(new Map<number, number>());
    const token = React.useRef(0);
    const composing = React.useRef(false);
    const draftRef = React.useRef(draft);
    const flightRef = React.useRef<Flight | null>(null);
    const motion = useMotion();
    const motionRef = React.useRef(motion);
    const clipId = `mp-ai-flight-clip-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    motionRef.current = motion;

    React.useImperativeHandle(forwardedRef, () => textareaRef.current as HTMLTextAreaElement, []);

    const setFlight = (next: Flight | null) => {
      flightRef.current = next;
      setFlightState(next);
    };

    const cancel = (fade = true) => {
      if (frame.current !== null) {
        cancelAnimationFrame(frame.current);
        frame.current = null;
      }
      const previous = flightRef.current;
      const svg = flightSvgRef.current;
      if (fade && previous && svg && !motionRef.current.reducedMotion) {
        const painted = clamp(Number.parseFloat(svg.dataset.mpProgress ?? '0') || 0, 0, 1);
        if (!(previous.phase === 'merge' && painted >= 0.995)) {
          const paint = {
            fill: svg.style.getPropertyValue('--mp-ai-target-fill'),
            stroke: svg.style.getPropertyValue('--mp-ai-target-stroke'),
            ink: svg.style.getPropertyValue('--mp-ai-focus-ink'),
            wash: svg.style.getPropertyValue('--mp-ai-focus-wash'),
          };
          setExits((items) => [...items.slice(-2), { flight: previous, progress: painted, paint }]);
          const timer = window.setTimeout(() => {
            exitTimers.current.delete(previous.token);
            setExits((items) => items.filter((item) => item.flight.token !== previous.token));
          }, 150);
          exitTimers.current.set(previous.token, timer);
        }
      }
      token.current += 1;
      setFlight(null);
      spring.current?.set(0, { immediate: true });
    };

    layoutEffect(() => {
      if (!hasSuggestions) {
        if (flightRef.current) cancel(false);
        setExits((current) => (current.length ? [] : current));
        return;
      }
      const driver = createSpring(0);
      spring.current = driver;
      const unsubscribe = driver.subscribe(setProgress);
      return () => {
        unsubscribe();
        driver.destroy();
        spring.current = null;
        if (frame.current !== null) cancelAnimationFrame(frame.current);
        frame.current = null;
        exitTimers.current.forEach((timer) => window.clearTimeout(timer));
        exitTimers.current.clear();
      };
    }, [hasSuggestions]);

    layoutEffect(() => {
      spring.current?.configure({ stiffness: motion.stiffness, damping: motion.damping });
    }, [hasSuggestions, motion.stiffness, motion.damping]);

    layoutEffect(() => {
      if (!motion.reducedMotion || !exits.length) return;
      exitTimers.current.forEach((timer) => window.clearTimeout(timer));
      exitTimers.current.clear();
      setExits([]);
    }, [motion.reducedMotion, exits.length]);

    layoutEffect(() => {
      const layer = flightSvgRef.current;
      const root = rootRef.current;
      const shape = root?.querySelector<SVGElement>('.mp-composer__surface .mp-composer__shape');
      const wash = root?.querySelector<SVGElement>('.mp-composer__surface .mp-focus-contour__wash');
      if (!layer || !shape) return;
      const surface = getComputedStyle(shape);
      layer.style.setProperty('--mp-ai-target-fill', surface.fill);
      layer.style.setProperty('--mp-ai-target-stroke', surface.stroke);
      if (wash) {
        const focus = getComputedStyle(wash);
        const contour = wash.closest<SVGElement>('.mp-focus-contour');
        const visible =
          focus.display !== 'none' && (!contour || getComputedStyle(contour).display !== 'none');
        layer.style.setProperty('--mp-ai-focus-ink', focus.fill);
        layer.style.setProperty(
          '--mp-ai-focus-wash',
          `${visible ? clamp(Number.parseFloat(focus.opacity) || 0, 0, 1) * 100 : 0}%`,
        );
      }
    }, [flight, progress]);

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
        // A controlled value update can leave the textarea scrolled to its
        // previous line. Reveal an accepted append without scrolling the page
        // or moving someone who is editing the middle of the draft.
        if (current.caret === draft.length) textarea.scrollTop = textarea.scrollHeight;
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
      if (!hasSuggestions) return;
      const abort = () => {
        if (flightRef.current) cancel(false);
        exitTimers.current.forEach((timer) => window.clearTimeout(timer));
        exitTimers.current.clear();
        setExits((items) => (items.length ? [] : items));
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
                Math.abs(bounds.width / current.size.scaleX - current.size.width) > 0.5 ||
                Math.abs((input.top - bounds.top) / current.size.scaleY - current.target.y) > 0.5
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
    }, [hasSuggestions]);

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
      const separate =
        startOffset === current.length &&
        current.length > 0 &&
        !current.endsWith(appendSeparator) &&
        !suggestion.text.startsWith(appendSeparator);
      const insertion = separate ? appendSeparator + suggestion.text : suggestion.text;
      const next = current.slice(0, startOffset) + insertion + current.slice(endOffset);
      if (maxLength !== undefined && maxLength >= 0 && next.length > maxLength) {
        setAnnouncement({ text: rejectedMessage, token: ++token.current });
        return;
      }

      const containerBox = root.getBoundingClientRect();
      const sourceBox = button.getBoundingClientRect();
      const rootStyle = getComputedStyle(root);
      const width = Number.parseFloat(rootStyle.width) || root.clientWidth || containerBox.width;
      const height = Number.parseFloat(rootStyle.height) || root.clientHeight || containerBox.height;
      const scaleX = containerBox.width / width || 1;
      const scaleY = containerBox.height / height || 1;
      const sourceStyle = getComputedStyle(button, '::before');
      let materialScaleX = 1;
      let materialScaleY = 1;
      if (sourceStyle.transform !== 'none') {
        try {
          const matrix = new DOMMatrixReadOnly(sourceStyle.transform);
          materialScaleX = Math.hypot(matrix.a, matrix.b) || 1;
          materialScaleY = Math.hypot(matrix.c, matrix.d) || 1;
        } catch {
          // Keep the native bounds when an engine cannot parse the transform.
        }
      }
      const icon = button.querySelector('svg');
      const source = {
        x: (sourceBox.left - containerBox.left + sourceBox.width / 2) / scaleX,
        y: (sourceBox.top - containerBox.top + sourceBox.height / 2) / scaleY,
        width: (sourceBox.width / scaleX) * materialScaleX,
        height: (sourceBox.height / scaleY) * materialScaleY,
        labelWidth: sourceBox.width / scaleX,
        labelHeight: sourceBox.height / scaleY,
        fill: sourceStyle.backgroundColor,
        stroke: sourceStyle.borderTopColor,
        ink: getComputedStyle(button).color,
        iconInk: icon ? getComputedStyle(icon).color : getComputedStyle(button).color,
        opacity: clamp(Number.parseFloat(getComputedStyle(button).opacity) || 0, 0, 1),
      };

      cancel();
      textarea.focus({ preventScroll: true });
      if (document.activeElement !== textarea) return;
      textarea.setSelectionRange(startOffset, endOffset);
      if (next === current) {
        textarea.setSelectionRange(
          startOffset + suggestion.text.length,
          startOffset + suggestion.text.length,
        );
        return;
      }

      const surface = control.querySelector<SVGSVGElement>('.mp-composer__surface');
      const targetBox = (surface ?? control).getBoundingClientRect();
      const viewWidth = surface?.viewBox.baseVal.width || targetBox.width / scaleX;
      const renderScale = targetBox.width / scaleX / viewWidth || 1;
      const currentProgress = clamp(Number.parseFloat(surface?.dataset.mpProgress ?? '0') || 0, 0, 1);
      // Account for the current body and its eventual width after a new draft
      // separates the send action. Both remain safe landing positions.
      const finalProgress = next.trim() ? 1 : 0;
      const bodyWidth = Math.max(
        1,
        (viewWidth - 58 * Math.max(currentProgress, finalProgress)) * renderScale,
      );
      const bodyRadius = Math.min(28, targetBox.height / scaleY / 2, bodyWidth / 2);
      const halfStraight = Math.max(2, bodyWidth / 2 - bodyRadius);
      const radius = Math.max(1, Math.min(source.height / 2, 22, halfStraight - 2));
      const fillet = Math.max(1, Math.min(18, motion.radius, halfStraight - radius - 0.5));
      const margin = Math.min(bodyWidth / 2, bodyRadius + radius + fillet + 0.5);
      const left = (targetBox.left - containerBox.left) / scaleX;
      const target = {
        x: clamp(source.x, left + margin, left + bodyWidth - margin),
        y: (targetBox.top - containerBox.top) / scaleY,
      };
      const distance = Math.max(1, target.y - radius - source.y);
      const stopAt = clamp(1 - fillet / distance, 0.82, 0.97);
      const nextFlight: Flight = {
        token: ++token.current,
        phase: 'travel',
        suggestion,
        draft: current,
        next,
        caret: startOffset + insertion.length,
        selectionStart: startOffset,
        selectionEnd: endOffset,
        source,
        target,
        size: { width, height, scaleX, scaleY },
        stopAt,
        radius,
        fillet,
        approachGap: clamp(distance * 0.25, 1, fillet),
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

    const renderFlight = (current: Flight, currentProgress: number, exit?: ExitFlight) => {
      const q = clamp(currentProgress, 0, 1);
      const approach = clamp(q / current.stopAt, 0, 1);
      const settle = clamp((q - current.stopAt) / (1 - current.stopAt), 0, 1);
      const depart = 1 - (1 - approach) ** 2;
      const submerge = settle * settle * (3 - 2 * settle);
      const t = clamp((approach - 0.1) / 0.45, 0, 1);
      const compact = t * t * (3 - 2 * t);
      const width = current.source.width + (current.radius * 2 - current.source.width) * compact;
      const height = current.source.height + (current.radius * 2 - current.source.height) * compact;
      const x = current.source.x + (current.target.x - current.source.x) * depart;
      const stagedY = current.target.y - current.radius - current.approachGap;
      // Finish compacting before the neck begins. A modest initial fillet grows
      // with the approach, so a nearby source does not acquire a wide bridge in
      // a single frame as soon as its rounded shape becomes a circle.
      const closing = clamp((approach - 0.55) / 0.45, 0, 1);
      const closeEase = closing * closing * (3 - 2 * closing);
      const approachY = current.source.y + (stagedY - current.source.y) * (0.35 * compact + 0.65 * closeEase);
      const initialGap = Math.max(1, current.target.y - current.radius - current.source.y);
      const compactGap = initialGap * 0.65 + current.approachGap * 0.35;
      const initialFillet = Math.min(current.fillet, Math.max(0.25, compactGap * 0.45));
      const fillet = initialFillet + (current.fillet - initialFillet) * closeEase * closeEase;
      // The exposed cap narrows as the disk enters the field. It reaches zero
      // before the flight is removed, so the material never pops out of view.
      const y = approachY + (current.target.y + current.radius - approachY) * submerge;
      const exponent = motion.superellipse + (2 - motion.superellipse) * compact;
      const connected = compact >= 1 && current.target.y - y - current.radius < fillet * 2;
      const joint = connected ? lineJoint(x, y, current.radius, current.target.y, fillet) : null;
      const shape = superellipsePath(width, height, exponent, height / 2, height / 2);
      const mix = clamp((approach - 0.08) / 0.6, 0, 1);
      const blend = mix * mix * (3 - 2 * mix);
      const ghostOpacity =
        current.source.opacity + (1 - current.source.opacity) * clamp(approach / 0.2, 0, 1);
      const labelWidth =
        current.source.labelWidth + (current.radius * 2 - current.source.labelWidth) * compact;
      const uniqueClip = `${clipId}-${current.token}-${exit ? 'exit' : 'active'}`;
      return (
        <div
          key={`${current.token}-${exit ? 'exit' : 'active'}`}
          data-slot="composer-flight"
          className={exit ? 'mp-ai-composer__moving mp-ai-composer__moving--exit' : 'mp-ai-composer__moving'}
          data-mp-prompt-exit={exit ? '' : undefined}
          aria-hidden="true"
        >
          <svg
            ref={exit ? undefined : flightSvgRef}
            className="mp-ai-composer__flight"
            viewBox={`0 0 ${current.size.width} ${current.size.height}`}
            style={
              {
                width: current.size.width,
                height: current.size.height,
                opacity: ghostOpacity,
                '--mp-ai-blend': `${rounded(blend * 100)}%`,
                '--mp-ai-source-fill': current.source.fill,
                '--mp-ai-source-stroke': current.source.stroke,
                ...(exit
                  ? {
                      '--mp-ai-target-fill': exit.paint.fill,
                      '--mp-ai-target-stroke': exit.paint.stroke,
                      '--mp-ai-focus-ink': exit.paint.ink,
                      '--mp-ai-focus-wash': exit.paint.wash,
                    }
                  : {}),
              } as React.CSSProperties
            }
            data-mp-prompt-flight={exit ? undefined : current.phase}
            data-mp-progress={rounded(q)}
            data-mp-submerge={rounded(submerge)}
            data-mp-visible-cap={rounded(Math.max(0, current.target.y - (y - current.radius)))}
            data-mp-target-y={rounded(current.target.y)}
          >
            <defs>
              <clipPath id={uniqueClip} clipPathUnits="userSpaceOnUse">
                <rect x="-48" y="-48" width={current.size.width + 96} height={current.target.y + 48} />
              </clipPath>
            </defs>
            {joint && (
              <JointPaint
                d={joint.path}
                bounds={joint.bounds}
                blur={motion.fusionBlur}
                className="mp-ai-composer__joint"
              />
            )}
            <g clipPath={connected ? `url(#${uniqueClip})` : undefined}>
              <path
                d={shape}
                transform={`translate(${rounded(x - width / 2)} ${rounded(y - height / 2)})`}
                className={
                  connected
                    ? 'mp-ai-composer__material mp-ai-composer__material--connected'
                    : 'mp-ai-composer__material'
                }
              />
            </g>
            {joint && <path d={joint.outline} className="mp-ai-composer__outline" />}
          </svg>
          <span
            className="mp-ai-composer__flight-label"
            style={{
              left: x - labelWidth / 2,
              top: y - current.source.labelHeight / 2,
              width: labelWidth,
              height: current.source.labelHeight,
              opacity: (1 - compact) * ghostOpacity,
              color: current.source.ink,
            }}
          >
            <span style={{ color: current.source.iconInk }} className="mp-ai-composer__flight-icon">
              <SuggestionIcon />
            </span>
            <span className="mp-ai-composer__suggestion-text mp:min-w-0 mp:overflow-hidden mp:text-ellipsis mp:whitespace-nowrap">
              {current.suggestion.label}
            </span>
          </span>
        </div>
      );
    };

    return (
      <div
        ref={rootRef}
        data-slot="composer"
        className={cn(
          'mp-ai-composer mp:relative mp:isolate mp:min-w-0 mp:w-full mp:text-foreground mp:font-control',
          !legacyClassName && className,
        )}
        style={cornerStyle(motion.superellipse)}
        data-mp-feedback-reduced={motion.reducedMotion ? '' : undefined}
      >
        {suggestions.length > 0 && (
          <div
            {...feedbackKeyboard}
            data-slot="composer-suggestions"
            className="mp-ai-composer__suggestions mp:relative mp:z-[4] mp:flex mp:flex-wrap mp:items-center mp:gap-2 mp:mb-3"
            role="group"
            aria-label={suggestionsLabel}
          >
            {suggestions.map((suggestion) => (
              <span
                key={suggestion.id}
                className="mp-ai-composer__suggestion-frame mp:relative mp:isolate mp:inline-flex mp:min-w-0 mp:max-w-full"
              >
                <button
                  type="button"
                  data-slot="composer-suggestion"
                  className="mp-ai-composer__suggestion mp:relative mp:isolate mp:box-border mp:inline-flex mp:items-center mp:justify-center mp:gap-[7px] mp:min-w-0 mp:max-w-full mp:h-control mp:px-[15px] mp:py-0 mp:text-foreground mp:cursor-pointer"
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
                  <span
                    data-slot="composer-suggestion-label"
                    className="mp-ai-composer__suggestion-text mp:min-w-0 mp:overflow-hidden mp:text-ellipsis mp:whitespace-nowrap"
                  >
                    {suggestion.label}
                  </span>
                </button>
                <MaterialOutline
                  className="mp-ai-composer__suggestion-outline"
                  radius={22}
                  exponent={motion.superellipse}
                />
              </span>
            ))}
          </div>
        )}
        <ComposerCore
          {...composerProps}
          ref={textareaRef}
          draft={draft}
          resetValue={value === undefined ? initial.current : value}
          onDraftReset={() => {
            if (flightRef.current) cancel();
            setAnnouncement({ text: '', token: ++token.current });
            if (value === undefined) setUncontrolled(initial.current);
          }}
          onDraftChange={(next) => {
            if (flightRef.current) cancel();
            if (value === undefined) setUncontrolled(next);
            onValueChange?.(next);
          }}
          hasSuggestionLayout={suggestionsProp !== undefined}
          className={legacyClassName ? className : undefined}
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
        {exits.map((exit) => renderFlight(exit.flight, exit.progress, exit))}
        {flight && !motion.reducedMotion && renderFlight(flight, progress)}
        {suggestionsProp !== undefined && (
          <span
            data-slot="composer-announcement"
            className="mp-ai-composer__announcement"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <span key={announcement.token}>{announcement.text}</span>
          </span>
        )}
      </div>
    );
  },
);
