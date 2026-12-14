'use client';

import * as React from 'react';
import { fillet } from './core/index.js';
import { SeamBlur } from './joint-paint.js';
import { useFormReset } from './form-state.js';
import { useMotion, useSpring } from './motion.js';

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const fmt = (value: number) => Number(value.toFixed(3));
const useClientLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

export interface ChatComposerProps extends Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'value' | 'defaultValue' | 'onChange' | 'onSubmit' | 'children' | 'className' | 'rows'
> {
  /** Accessible name of the text field. */
  label?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * Called with the untrimmed draft. Returning false or rejecting keeps the
   * draft. A normal return, including an asynchronously resolved void, accepts it.
   */
  onSend: (message: string) => boolean | void | Promise<boolean | void>;
  /** Optional application-defined action represented by the plus button. */
  onAttach?: () => void;
  /** Optional application-defined action. This component never records audio. */
  onVoice?: () => void;
  attachLabel?: string;
  voiceLabel?: string;
  sendLabel?: string;
  sendingLabel?: string;
  errorMessage?: string;
  className?: string;
}

function useComposerSize(ref: React.RefObject<HTMLDivElement | null>) {
  const [size, setSize] = React.useState({ width: 320, height: 56 });
  useClientLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      const width = Math.round(rect.width * 10) / 10;
      const height = Math.round(rect.height * 10) / 10;
      if (width > 0 && height > 0) {
        setSize((previous) =>
          previous.width === width && previous.height === height ? previous : { width, height },
        );
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

function roundedSurface(width: number, height: number, r: number) {
  return `M${fmt(r)} 0 H${fmt(width - r)} A${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(width)} ${fmt(r)} V${fmt(height - r)} A${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(width - r)} ${fmt(height)} H${fmt(r)} A${fmt(r)} ${fmt(r)} 0 0 1 0 ${fmt(height - r)} V${fmt(r)} A${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(r)} 0 Z`;
}

/** One stroked outline follows the exact tangencies while the button detaches. */
function surfaceGeometry(width: number, height: number, progress: number, radius: number) {
  const bodyWidth = width - 58 * progress;
  const bodyRadius = Math.min(28, height / 2);
  const bodyX = bodyWidth - bodyRadius;
  const cy = height / 2;
  const buttonX = width - 28;
  const buttonRadius = 22;
  const fromEdge = buttonX - bodyWidth;
  // Until the tangencies cross the button's center the exposed portion is
  // the minor arc. Always taking the long arc creates a second, offset disk.
  const cap = (x: number) => `A${buttonRadius} ${buttonRadius} 0 ${x < buttonX ? 1 : 0} 1`;
  // Decrease the fillet as the button separates, so the final gap is compact.
  const ending = clamp((progress - 0.68) / 0.32, 0, 1);
  const filletRadius = Math.max(2, Math.min(18, radius * 0.62)) * (1 - ending) + 2 * ending;
  const xy = (point: { x: number; y: number }) => `${fmt(point.x)} ${fmt(point.y)}`;
  const arc = `A${fmt(filletRadius)} ${fmt(filletRadius)} 0 0 0`;
  const outer = `A${fmt(bodyRadius)} ${fmt(bodyRadius)} 0 0 1`;
  const end = `H${fmt(bodyRadius)} ${outer} 0 ${fmt(height - bodyRadius)} V${fmt(bodyRadius)} ${outer} ${fmt(bodyRadius)} 0 Z`;

  if (fromEdge > -buttonRadius && fromEdge < buttonRadius + 2 * filletRadius) {
    // The center of a circle tangent to the right edge lies one fillet radius
    // outside it. Intersect that line with the expanded action circle.
    const dx = fromEdge - filletRadius;
    const h2 = (buttonRadius + filletRadius) ** 2 - dx ** 2;
    const h = Math.sqrt(Math.max(0, h2));
    const lineY = cy - h;
    if (h2 > 0 && lineY >= bodyRadius) {
      const a = { x: bodyWidth, y: lineY };
      const b = {
        x: buttonX - (dx * buttonRadius) / (buttonRadius + filletRadius),
        y: cy - (h * buttonRadius) / (buttonRadius + filletRadius),
      };
      const c = { x: b.x, y: height - b.y };
      const d = { x: a.x, y: height - a.y };
      const outline = `M${fmt(bodyRadius)} 0 H${fmt(bodyX)} ${outer} ${fmt(bodyWidth)} ${fmt(bodyRadius)} V${fmt(a.y)} ${arc} ${xy(b)} ${cap(b.x)} ${xy(c)} ${arc} ${xy(d)} V${fmt(height - bodyRadius)} ${outer} ${fmt(bodyX)} ${fmt(height)} ${end}`;
      const bridge = `M${xy(a)} ${arc} ${xy(b)} L${xy(c)} ${arc} ${xy(d)} Z`;
      return { state: 'fused' as const, outline, bridge, bodyWidth, buttonX, cy };
    }

    // Where the connection reaches a rounded corner, use the shared exact
    // circle-to-circle fillet and mirror it around the horizontal centerline.
    const corner = fillet(bodyX, bodyRadius, bodyRadius, buttonX, cy, buttonRadius, filletRadius);
    if (corner && corner.points[0].x >= bodyX - 0.001 && corner.points[0].y <= bodyRadius + 0.001) {
      const [a, b] = corner.points;
      const c = { x: b.x, y: height - b.y };
      const d = { x: a.x, y: height - a.y };
      const outline = `M${fmt(bodyRadius)} 0 H${fmt(bodyX)} ${outer} ${xy(a)} ${arc} ${xy(b)} ${cap(b.x)} ${xy(c)} ${arc} ${xy(d)} ${outer} ${fmt(bodyX)} ${fmt(height)} ${end}`;
      const bridge = `M${xy(a)} ${arc} ${xy(b)} L${xy(c)} ${arc} ${xy(d)} Z`;
      return { state: 'fused' as const, outline, bridge, bodyWidth, buttonX, cy };
    }
  }
  const contained = fromEdge < buttonRadius;
  return {
    state: contained ? ('contained' as const) : ('separate' as const),
    outline: roundedSurface(bodyWidth, height, bodyRadius),
    bridge: null,
    bodyWidth,
    buttonX,
    cy,
  };
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function VoiceIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="9" y="3.5" width="6" height="11" rx="3" />
      <path d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5M9 20.5h6" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" />
    </svg>
  );
}

/** A text composer whose action separates from, and rejoins, the input surface. */
export const ChatComposer = React.forwardRef<HTMLTextAreaElement, ChatComposerProps>(function ChatComposer(
  {
    label = 'Message',
    value,
    defaultValue = '',
    onValueChange,
    onSend,
    onAttach,
    onVoice,
    attachLabel = 'Add attachment',
    voiceLabel = 'Voice input',
    sendLabel = 'Send message',
    sendingLabel = 'Sending message',
    errorMessage = 'Message not sent. Please try again.',
    className,
    disabled = false,
    placeholder = 'Write a message…',
    form,
    onKeyDown,
    onCompositionStart,
    onCompositionEnd,
    'aria-describedby': describedBy,
    ...textareaProps
  },
  forwardedRef,
) {
  const initial = React.useRef(defaultValue);
  const [internal, setInternal] = React.useState(initial.current);
  const draft = value === undefined ? internal : value;
  const [pending, setPending] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const pendingRef = React.useRef(false);
  const revision = React.useRef(0);
  const actualRef = React.useRef(draft);
  const previousValue = React.useRef(draft);
  const mounted = React.useRef(false);
  const composing = React.useRef(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const controlRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const actionRef = React.useRef<HTMLButtonElement>(null);
  const uniqueId = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const filterId = `mp-composer-blur-${uniqueId}`;
  const errorId = `mp-composer-error-${uniqueId}`;
  const { width, height } = useComposerSize(controlRef);
  const settings = useMotion();
  const hasText = draft.trim().length > 0;
  const showSend = hasText || pending;
  const animated = useSpring(showSend ? 1 : 0);
  const progress = clamp(animated, 0, 1);
  const geometry = surfaceGeometry(width, height, progress, settings.radius);
  const blur = clamp(settings.fusionBlur, 0, 10) * 0.15;
  const accented = showSend && geometry.state === 'separate';
  const actionDisabled = disabled || pending || (!hasText && !onVoice);

  React.useImperativeHandle(forwardedRef, () => textareaRef.current as HTMLTextAreaElement, []);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useClientLayoutEffect(() => {
    actualRef.current = draft;
    if (previousValue.current !== draft) {
      previousValue.current = draft;
      revision.current += 1;
    }
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${clamp(textarea.scrollHeight, 44, 132)}px`;
    }
  }, [draft, width]);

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
      revision.current += 1;
      setFailed(false);
      const next = value === undefined ? initial.current : value;
      if (value === undefined) setInternal(next);
      if (textareaRef.current) textareaRef.current.value = next;
    },
  );

  const change = (next: string) => {
    revision.current += 1;
    setFailed(false);
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };

  const send = async () => {
    const text = actualRef.current;
    if (disabled || pendingRef.current || !text.trim()) return;
    const sentRevision = revision.current;
    pendingRef.current = true;
    setPending(true);
    setFailed(false);
    try {
      const accepted = await onSend(text);
      if (!mounted.current) return;
      if (accepted === false) {
        setFailed(true);
      } else if (revision.current === sentRevision && actualRef.current === text) {
        change('');
        if (document.activeElement === actionRef.current || document.activeElement === textareaRef.current) {
          textareaRef.current?.focus();
        }
      }
    } catch {
      if (mounted.current) setFailed(true);
    } finally {
      pendingRef.current = false;
      if (mounted.current) setPending(false);
    }
  };

  const description = [describedBy, failed ? errorId : undefined].filter(Boolean).join(' ') || undefined;

  return (
    <div ref={rootRef} className={['mp-composer', className].filter(Boolean).join(' ')}>
      <div ref={controlRef} className="mp-composer__control" data-disabled={disabled ? '' : undefined}>
        <svg
          className="mp-composer__surface"
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          data-mp-geometry={geometry.state}
          data-mp-progress={fmt(progress)}
        >
          <defs>
            <filter
              id={filterId}
              filterUnits="userSpaceOnUse"
              colorInterpolationFilters="sRGB"
              x={geometry.bodyWidth - 46}
              y={0}
              width="110"
              height={height}
            >
              <SeamBlur sigma={blur} />
            </filter>
          </defs>
          <path d={geometry.outline} className="mp-composer__shape" />
          {geometry.state === 'separate' && (
            <circle
              cx={geometry.buttonX}
              cy={geometry.cy}
              r="22"
              className={accented ? 'mp-composer__shape mp-composer__shape--active' : 'mp-composer__shape'}
            />
          )}
          {geometry.bridge && blur > 0 && (
            <path
              d={geometry.bridge}
              className="mp-composer__join"
              filter={`url(#${filterId})`}
              data-mp-bridge
            />
          )}
        </svg>
        {onAttach && (
          <button
            className="mp-composer__attach"
            type="button"
            disabled={disabled}
            aria-label={attachLabel}
            onClick={onAttach}
          >
            <PlusIcon />
          </button>
        )}
        <textarea
          {...textareaProps}
          ref={textareaRef}
          className="mp-composer__input"
          aria-label={label}
          aria-describedby={description}
          disabled={disabled}
          form={form}
          rows={1}
          placeholder={placeholder}
          value={draft}
          onChange={(event) => change(event.currentTarget.value)}
          onCompositionStart={(event) => {
            composing.current = true;
            onCompositionStart?.(event);
          }}
          onCompositionEnd={(event) => {
            composing.current = false;
            onCompositionEnd?.(event);
          }}
          onKeyDown={(event) => {
            onKeyDown?.(event);
            if (
              event.defaultPrevented ||
              event.key !== 'Enter' ||
              event.shiftKey ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey
            )
              return;
            if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
            event.preventDefault();
            if (!event.repeat) void send();
          }}
        />
        <button
          ref={actionRef}
          className="mp-composer__action"
          data-accented={accented ? '' : undefined}
          data-empty={!showSend && !onVoice ? '' : undefined}
          type="button"
          aria-label={pending ? sendingLabel : hasText ? sendLabel : onVoice ? voiceLabel : sendLabel}
          aria-busy={pending || undefined}
          disabled={actionDisabled}
          onClick={() => {
            if (hasText) void send();
            else onVoice?.();
          }}
        >
          {pending ? (
            <span className="mp-composer__pending" aria-hidden="true">
              ···
            </span>
          ) : hasText ? (
            <SendIcon />
          ) : onVoice ? (
            <VoiceIcon />
          ) : null}
        </button>
      </div>
      {failed && (
        <div id={errorId} className="mp-composer__error" role="status">
          {errorMessage}
        </div>
      )}
    </div>
  );
});
