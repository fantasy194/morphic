'use client';

import * as React from 'react';
import { cornerStyle } from './corners.js';
import { FocusContour } from './field-focus.js';
import { JointPaint } from './joint-paint.js';
import { useHeightSpring } from './height-spring.js';
import { useFormReset } from './form-state.js';
import { useMotion, useSpring } from './motion.js';
import { feedbackKeyboard } from './feedback.js';
import { createSuperellipseCorner, superellipsePath, type SuperellipseCubic } from './superellipse.js';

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

function useComposerSize(
  control: React.RefObject<HTMLDivElement | null>,
  input: React.RefObject<HTMLTextAreaElement | null>,
  draft: string,
  placeholder: string | undefined,
  wrap: string | undefined,
  hasAttachment: boolean,
) {
  const [size, setSize] = React.useState<{
    width: number;
    target: number;
    min: number;
    max: number;
    scroll: boolean;
  }>();

  const measure = React.useCallback(() => {
    const node = control.current;
    const field = input.current;
    if (!node || !field || !field.clientWidth) return;
    const width = Number.parseFloat(getComputedStyle(node).width);
    const style = getComputedStyle(field);
    const min = Math.max(44, Number.parseFloat(style.minHeight) || 0);
    const max = Math.max(min, Number.parseFloat(style.maxHeight) || 132);
    // Read the native line breaks, including IME text. Never leave a scrollbar
    // in the measuring width or feed the animated height back into the spring.
    const { height, overflowY } = field.style;
    const top = field.scrollTop;
    field.style.overflowY = 'hidden';
    field.style.height = '0px';
    const natural = field.scrollHeight;
    field.style.height = height;
    field.style.overflowY = overflowY;
    field.scrollTop = top;
    const target = clamp(natural, min, max);
    const scroll = natural > max;
    setSize((old) =>
      old?.width === width &&
      old.target === target &&
      old.min === min &&
      old.max === max &&
      old.scroll === scroll
        ? old
        : { width, target, min, max, scroll },
    );
  }, [control, input]);

  useClientLayoutEffect(measure, [measure, draft, placeholder, wrap, hasAttachment]);
  useClientLayoutEffect(() => {
    const node = control.current;
    if (!node) return;
    const fonts = node.ownerDocument.fonts;
    fonts?.addEventListener('loadingdone', measure);
    let lastWidth = node.clientWidth;
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(([entry]) => {
            const width = entry.borderBoxSize?.[0]?.inlineSize ?? node.clientWidth;
            if (width === lastWidth) return;
            lastWidth = width;
            measure();
          });
    observer?.observe(node);
    if (!observer) window.addEventListener('resize', measure);
    return () => {
      fonts?.removeEventListener('loadingdone', measure);
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', measure);
    };
  }, [control, measure]);

  const animated = useHeightSpring(size?.target);
  const inputHeight = size && animated !== undefined ? clamp(animated, size.min, size.max) : undefined;
  return { width: size?.width ?? 320, height: (inputHeight ?? 44) + 12, inputHeight, scroll: size?.scroll };
}

function cornerPath(
  segments: SuperellipseCubic[],
  centerX: number,
  centerY: number,
  sx: 1 | -1,
  sy: 1 | -1,
  reverse = false,
) {
  const transform = (point: { x: number; y: number }) =>
    `${fmt(centerX + sx * point.x)} ${fmt(centerY + sy * point.y)}`;
  const list = reverse ? [...segments].reverse() : segments;
  return list
    .map((segment) => {
      const controls = reverse ? [segment[2], segment[1], segment[0]] : [segment[1], segment[2], segment[3]];
      return `C ${controls.map(transform).join(' ')}`;
    })
    .join(' ');
}

/** One stroked outline follows the exact tangencies while the button detaches. */
function surfaceGeometry(width: number, height: number, progress: number, radius: number, exponent: number) {
  const bodyWidth = Math.max(1, width - 58 * progress);
  const bodyRadius = Math.min(28, height / 2, bodyWidth / 2);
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
  const mayConnect = fromEdge > -buttonRadius && fromEdge < buttonRadius + 2 * filletRadius;
  const corner = mayConnect ? createSuperellipseCorner(bodyRadius, bodyRadius, exponent) : null;

  const joined = (a: { x: number; y: number }, b: { x: number; y: number }, t: number, onSide: boolean) => {
    const fullCorner = corner?.segments() ?? [];
    const finish = `H${fmt(bodyRadius)} ${cornerPath(fullCorner, bodyRadius, height - bodyRadius, -1, -1)} V${fmt(bodyRadius)} ${cornerPath(fullCorner, bodyRadius, bodyRadius, -1, 1, true)} Z`;
    const c = { x: b.x, y: height - b.y };
    const d = { x: a.x, y: height - a.y };
    const upper = corner?.segments(t) ?? [];
    const lower = cornerPath(upper, bodyX, height - bodyRadius, 1, -1, true);
    const top = cornerPath(upper, bodyX, bodyRadius, 1, 1);
    const before = onSide ? `V${fmt(a.y)}` : '';
    const after = onSide ? `V${fmt(height - bodyRadius)}` : '';
    const outline = `M${fmt(bodyRadius)} 0 H${fmt(bodyX)} ${top} ${before} ${arc} ${xy(b)} ${cap(b.x)} ${xy(c)} ${arc} ${xy(d)} ${after} ${lower} ${finish}`;
    const bridge = `M${xy(a)} ${arc} ${xy(b)} L${xy(c)} ${arc} ${xy(d)} Z`;
    const minX = Math.min(a.x, b.x, c.x, d.x) - filletRadius;
    const maxX = Math.max(a.x, b.x, c.x, d.x) + filletRadius;
    const minY = Math.min(a.y, b.y, c.y, d.y) - filletRadius;
    const maxY = Math.max(a.y, b.y, c.y, d.y) + filletRadius;
    return {
      state: 'fused' as const,
      outline,
      bridge,
      bridgeBounds: { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
      bodyWidth,
      buttonX,
      cy,
    };
  };

  if (mayConnect) {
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
      return joined(a, b, 1, true);
    }

    // Find where the outward-offset rendered superellipse meets the button's
    // expanded circle. Both the point and normal come from the actual Bézier.
    if (corner) {
      const at = (t: number) => {
        const point = corner.point(t);
        const a = { x: bodyX + point.x, y: bodyRadius + point.y };
        const center = { x: a.x + filletRadius * point.nx, y: a.y + filletRadius * point.ny };
        return {
          a,
          center,
          error: (center.x - buttonX) ** 2 + (center.y - cy) ** 2 - (buttonRadius + filletRadius) ** 2,
        };
      };
      if (at(0).error >= 0 && at(1).error <= 0) {
        let low = 0;
        let high = 1;
        for (let i = 0; i < 32; i++) {
          const middle = (low + high) / 2;
          if (at(middle).error > 0) low = middle;
          else high = middle;
        }
        const t = (low + high) / 2;
        const { a, center } = at(t);
        const factor = buttonRadius / (buttonRadius + filletRadius);
        const b = { x: buttonX + (center.x - buttonX) * factor, y: cy + (center.y - cy) * factor };
        return joined(a, b, t, false);
      }
    }
  }
  const contained = fromEdge < buttonRadius;
  return {
    state: contained ? ('contained' as const) : ('separate' as const),
    outline: superellipsePath(bodyWidth, height, exponent, bodyRadius),
    bridge: null,
    bridgeBounds: null,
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
  const errorId = `mp-composer-error-${uniqueId}`;
  const { width, height, inputHeight, scroll } = useComposerSize(
    controlRef,
    textareaRef,
    draft,
    placeholder,
    textareaProps.wrap,
    Boolean(onAttach),
  );
  const settings = useMotion();
  const hasText = draft.trim().length > 0;
  const showSend = hasText || pending;
  const animated = useSpring(showSend ? 1 : 0);
  const progress = clamp(animated, 0, 1);
  // Typing into an already open composer usually leaves the outline unchanged.
  const geometry = React.useMemo(
    () => surfaceGeometry(width, height, progress, settings.radius, settings.superellipse),
    [width, height, progress, settings.radius, settings.superellipse],
  );
  const blur = clamp(settings.fusionBlur, 0, 10);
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
  }, [draft]);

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
    <div
      ref={rootRef}
      className={['mp-composer', className].filter(Boolean).join(' ')}
      data-mp-feedback-reduced={settings.reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
      style={cornerStyle(settings.superellipse)}
    >
      <div ref={controlRef} className="mp-composer__control" data-disabled={disabled ? '' : undefined}>
        <svg
          className="mp-composer__surface"
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          data-mp-geometry={geometry.state}
          data-mp-progress={fmt(progress)}
        >
          <path d={geometry.outline} className="mp-composer__shape" />
          {geometry.state === 'separate' && (
            <circle
              cx={geometry.buttonX}
              cy={geometry.cy}
              r="22"
              className={accented ? 'mp-composer__shape mp-composer__shape--active' : 'mp-composer__shape'}
            />
          )}
          {geometry.bridge && geometry.bridgeBounds && blur > 0 && (
            <JointPaint
              d={geometry.bridge}
              bounds={geometry.bridgeBounds}
              blur={blur}
              className="mp-composer__join"
            />
          )}
          <FocusContour width={width} height={height} centerX={geometry.bodyWidth / 2}>
            <path d={geometry.outline} />
          </FocusContour>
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
          style={{ ...textareaProps.style, height: inputHeight, overflowY: scroll ? 'auto' : 'hidden' }}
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
