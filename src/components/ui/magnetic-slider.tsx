'use client';

import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { Slider as BaseSlider } from '@base-ui/react/slider';
import { DirectionProvider, useDirection } from '@base-ui/react/direction-provider';
import { Icon } from '../../primitives/icon.js';
import { Tooltip } from './tooltip.js';
import { FusionPair } from '../../primitives/fusion.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { RollingNumber } from './rolling-number.js';
import { feedbackKeyboard } from '../../motion/feedback.js';
import type { SliderProps } from './slider.js';
import type { RangeState } from '../../hooks/range-state.js';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const ease = (start: number, end: number, value: number) => {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
};

function forwardInputEvent<E extends React.SyntheticEvent>(event: E, input: HTMLInputElement): E {
  return new Proxy(event, {
    get(target, key) {
      if (key === 'currentTarget' || key === 'target') return input;
      const result = Reflect.get(target, key, target);
      return typeof result === 'function' ? result.bind(target) : result;
    },
  });
}

function withInputAttributes(
  children: React.ReactNode,
  attributes: React.InputHTMLAttributes<HTMLInputElement>,
): React.ReactNode {
  return React.Children.map(children, (child) => {
    if (!React.isValidElement(child)) return child;
    if (child.type === 'input') {
      return React.cloneElement(
        child as React.ReactElement<React.InputHTMLAttributes<HTMLInputElement>>,
        attributes,
      );
    }
    if (child.type === React.Fragment) {
      const fragment = child as React.ReactElement<{ children?: React.ReactNode }>;
      return React.cloneElement(fragment, {}, withInputAttributes(fragment.props.children, attributes));
    }
    return child;
  });
}

/** Measures the drawing area so circles remain circular at every container width. */
function useWidth<T extends HTMLElement>(initial = 300, enabled = true): [React.RefObject<T | null>, number] {
  const ref = React.useRef<T>(null);
  const [width, setWidth] = React.useState(initial);
  React.useEffect(() => {
    if (!enabled) return;
    const node = ref.current;
    if (!node) return;
    const measure = () => {
      const next = node.getBoundingClientRect().width;
      if (Number.isFinite(next) && next > 0) setWidth(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);
  return [ref, width];
}

/** Draws the optional magnetic stop around the shared slider state. */
export function MagneticSliderView({ options, range }: { options: SliderProps; range: RangeState }) {
  const {
    label,
    hideLabel = false,
    disabled = false,
    name,
    form,
    maxActionLabel,
    maxIcon,
    className,
    onValueCommitted,
    snapThreshold,
    showValue = true,
    formatValue,
    format,
    locale,
    suffix,
    getAriaValueText,
    startLabel,
    endLabel,
  } = options;
  const {
    low,
    high: maximum,
    increment,
    actual: current,
    actualRef: currentRef,
    root: rootRef,
    input,
    setInput,
    resetGesture,
    normalize,
    update,
  } = range;
  const contextDirection = useDirection();
  const [inheritedDirection, setInheritedDirection] = React.useState<'ltr' | 'rtl'>(contextDirection);
  const direction = options.dir === 'rtl' || options.dir === 'ltr' ? options.dir : inheritedDirection;
  const rightToLeft = direction === 'rtl';
  useLayout(() => {
    if (options.dir === 'ltr' || options.dir === 'rtl') return;
    const parent = rootRef.current?.parentElement;
    if (!parent) return;
    const updateDirection = () => {
      const next = contextDirection === 'rtl' || getComputedStyle(parent).direction === 'rtl' ? 'rtl' : 'ltr';
      setInheritedDirection((previous) => (previous === next ? previous : next));
    };
    updateDirection();
    const styleDirection = (style: string | null) =>
      /(?:^|;)\s*direction\s*:\s*([^;]+)/i.exec(style ?? '')?.[1].trim() ?? '';
    const observer =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver((changes) => {
            if (
              changes.some(
                (change) =>
                  change.attributeName !== 'style' ||
                  styleDirection(change.oldValue) !== (change.target as HTMLElement).style.direction,
              )
            )
              updateDirection();
          });
    for (let node: HTMLElement | null = parent; node; node = node.parentElement) {
      observer?.observe(node, {
        attributes: true,
        attributeOldValue: true,
        attributeFilter: ['dir', 'class', 'style'],
      });
    }
    return () => observer?.disconnect();
  }, [options.dir, contextDirection, rootRef]);
  // Base UI's thumb supplies its nested range input. Copy the remaining native
  // attributes at render time so they are also present in server markup.
  const inputAttributes = Object.fromEntries(
    Object.entries(options).filter(
      ([key, value]) =>
        value != null &&
        (key === 'id' ||
          key === 'title' ||
          key === 'required' ||
          key === 'role' ||
          key === 'dir' ||
          key === 'lang' ||
          key === 'accessKey' ||
          key === 'list' ||
          key === 'autoComplete' ||
          key === 'inputMode' ||
          key === 'autoFocus' ||
          key.startsWith('data-') ||
          (key.startsWith('aria-') &&
            !['aria-label', 'aria-labelledby', 'aria-describedby', 'aria-valuetext'].includes(key))),
    ),
  ) as React.InputHTMLAttributes<HTMLInputElement>;
  // The painted stop uses the last valid step. Preserve the declared maximum
  // on the native input, as the compact range does for a non-divisible step.
  inputAttributes.max = maximum;
  const [dragging, setDragging] = React.useState(false);
  const pointerStart = React.useRef<number | null>(null);
  const pointerCancelled = React.useRef(false);
  const draggingFromStop = React.useRef(false);
  const [surfaceRef, width] = useWidth<HTMLDivElement>();
  const { attraction, radius, stiffness, damping, reducedMotion } = useMotion();
  const formattedValue = formatValue ? (
    formatValue(current)
  ) : format || locale || suffix ? (
    <>
      <RollingNumber value={current} format={format} locale={locale} />
      {suffix && <span>{suffix}</span>}
    </>
  ) : (
    current
  );
  const valueText =
    options['aria-valuetext'] ??
    getAriaValueText?.(current) ??
    (suffix ? `${current} ${suffix}` : typeof formattedValue === 'string' ? formattedValue : undefined);
  const high = Math.max(low + increment, normalize(maximum));
  const end = normalize(maximum);
  const fraction = end > low ? (current - low) / (end - low) : 0;
  const animatedFraction = useSpring(fraction, {
    immediate: dragging,
    damping: current === end ? Math.max(0.76, damping) : damping,
  });
  const displayed = clamp(dragging ? fraction : animatedFraction, 0, 1);
  // The actual Base UI control runs from x=23 to x=width-55. The extra space
  // keeps the second disk stationary while the moving disk reaches its stop.
  const left = 23;
  const right = Math.max(left, width - 55);
  const diskX = left + (right - left) * displayed;
  const targetX = Math.max(left, width - 23);
  // The end stop responds only to the approaching thumb. Its hit area stays put.
  const sliderActive = dragging || Math.abs(fraction - animatedFraction) > 0.002;
  const sliderAffinity =
    !disabled && sliderActive ? clamp((100 - Math.abs(targetX - diskX)) / 65, 0, 1) * attraction : 0;
  const sliderSurface = clamp(useSpring(sliderAffinity), 0, 1);
  // A near miss only previews the join. The accepted value brings the two
  // centers together before the shared disk settles back to its resting size.
  const atStop = current === end && (!dragging || pointerStart.current === end);
  const arrival = useSpring(atStop ? 1 : 0, {
    from: 0,
    stiffness: stiffness * (atStop ? 0.42 : 1.4),
    // A lively material may overshoot the stop, but cannot detach it again.
    damping: Math.max(0.64, damping),
  });
  // Keep subpixel rebound of the incoming spring inside the merged disk.
  const near = 1 - ease(0.002, 0.002 + 32 / Math.max(1, right - left), 1 - displayed);
  const meet = near * ease(0.15, 0.72, arrival);
  // The scale response starts only once there is a single silhouette.
  const settle = useSpring(meet === 1 ? 1 : 0, {
    stiffness: stiffness * 1.8,
    damping: Math.max(0.7, damping),
  });
  const visualTargetX = targetX - 5 * sliderSurface * (1 - meet);
  const visualThumbX = diskX + (visualTargetX - diskX) * meet;
  const paintX = (x: number) => (rightToLeft ? width - x : x);
  const sharedRadius = 22 - 5 * settle;
  const thumbRadius = (21 - 1.2 * sliderSurface) * (1 - meet) + sharedRadius * meet;
  const stopRadius = (17 + 1.2 * sliderSurface) * (1 - meet) + sharedRadius * meet;

  resetGesture.current = () => {
    pointerCancelled.current = true;
    pointerStart.current = null;
    setDragging(false);
  };
  const cancelGesture = () => {
    pointerCancelled.current = true;
    setDragging(false);
    if (pointerStart.current !== null && pointerStart.current !== currentRef.current)
      update(pointerStart.current);
    pointerStart.current = null;
  };
  const latestCancel = React.useRef(cancelGesture);
  latestCancel.current = cancelGesture;
  React.useEffect(() => {
    const owner = input.current?.ownerDocument.defaultView;
    if (!owner) return;
    const cancelOnBlur = () => {
      if (pointerStart.current !== null) latestCancel.current();
    };
    owner.addEventListener('blur', cancelOnBlur);
    return () => owner.removeEventListener('blur', cancelOnBlur);
  }, [input]);
  React.useEffect(() => {
    if (disabled && pointerStart.current !== null) latestCancel.current();
  }, [disabled]);

  const control = (
    <BaseSlider.Root
      ref={rootRef}
      dir={direction}
      data-slot="slider"
      className={cn('mp-liquid-slider', className)}
      data-mp-feedback-reduced={reducedMotion ? '' : undefined}
      {...feedbackKeyboard}
      value={current}
      min={low}
      max={high}
      step={increment}
      disabled={disabled}
      name={name}
      form={form}
      style={options.style}
      onValueChange={(next, details) => {
        if (pointerCancelled.current && (details.reason === 'drag' || details.reason === 'track-press')) {
          details.cancel();
          return;
        }
        update(Array.isArray(next) ? next[0] : next);
      }}
      onValueCommitted={(next, details) => {
        setDragging(false);
        if (
          (pointerCancelled.current && details.reason !== 'keyboard') ||
          details.event.type.endsWith('cancel')
        )
          return;
        const raw = Array.isArray(next) ? next[0] : next;
        const threshold = clamp(snapThreshold ?? attraction * 0.15, 0, 1);
        const pointerRelease = details.reason === 'drag' || details.reason === 'track-press';
        const committed =
          pointerRelease && (raw - low) / (high - low) >= 1 - threshold ? end : normalize(raw);
        if (committed !== raw) update(committed);
        onValueCommitted?.(committed);
        pointerStart.current = null;
      }}
      onPointerDownCapture={(event) => {
        if (disabled || event.button !== 0 || !surfaceRef.current?.contains(event.target as Node)) return;
        if (input.current && !(event.target as Element).closest('button')) {
          const forwarded = forwardInputEvent(
            event,
            input.current,
          ) as unknown as React.PointerEvent<HTMLInputElement>;
          options.onPointerDownCapture?.(forwarded);
          options.onPointerDown?.(forwarded);
          if (event.defaultPrevented) return;
        }
        pointerStart.current = current;
        pointerCancelled.current = false;
        setDragging(true);
      }}
      onKeyDownCapture={(event) => {
        feedbackKeyboard.onKeyDownCapture(event);
        if (input.current && event.target === input.current) {
          options.onKeyDownCapture?.(
            forwardInputEvent(event, input.current) as unknown as React.KeyboardEvent<HTMLInputElement>,
          );
          if (event.defaultPrevented) return;
        }
        if (event.key === 'Escape' && pointerStart.current !== null) {
          cancelGesture();
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        pointerCancelled.current = false;
      }}
      onTouchStartCapture={(event) => {
        if (disabled || !surfaceRef.current?.contains(event.target as Node)) return;
        if (pointerStart.current === null) pointerStart.current = current;
        pointerCancelled.current = false;
        setDragging(true);
      }}
      onKeyUp={(event) => {
        if (input.current && event.target === input.current) {
          options.onKeyUp?.(
            forwardInputEvent(event, input.current) as unknown as React.KeyboardEvent<HTMLInputElement>,
          );
        }
      }}
      onKeyUpCapture={(event) => {
        feedbackKeyboard.onKeyUpCapture(event);
        if (input.current && event.target === input.current) {
          options.onKeyUpCapture?.(
            forwardInputEvent(event, input.current) as unknown as React.KeyboardEvent<HTMLInputElement>,
          );
        }
      }}
      onFocusCapture={(event) => {
        if (input.current && event.target === input.current) {
          options.onFocusCapture?.(
            forwardInputEvent(event, input.current) as unknown as React.FocusEvent<HTMLInputElement>,
          );
        }
      }}
      onBlurCapture={(event) => {
        feedbackKeyboard.onBlurCapture(event);
        if (input.current && event.target === input.current) {
          options.onBlurCapture?.(
            forwardInputEvent(event, input.current) as unknown as React.FocusEvent<HTMLInputElement>,
          );
        }
      }}
      onPointerMoveCapture={(event) => {
        if (input.current && !(event.target as Element).closest('button')) {
          const forwarded = forwardInputEvent(
            event,
            input.current,
          ) as unknown as React.PointerEvent<HTMLInputElement>;
          options.onPointerMoveCapture?.(forwarded);
          options.onPointerMove?.(forwarded);
        }
      }}
      onPointerEnter={(event) => {
        if (input.current) {
          options.onPointerEnter?.(
            forwardInputEvent(event, input.current) as unknown as React.PointerEvent<HTMLInputElement>,
          );
        }
      }}
      onPointerLeave={(event) => {
        if (input.current) {
          options.onPointerLeave?.(
            forwardInputEvent(event, input.current) as unknown as React.PointerEvent<HTMLInputElement>,
          );
        }
      }}
      onPointerUpCapture={(event) => {
        if (input.current && !(event.target as Element).closest('button')) {
          const forwarded = forwardInputEvent(
            event,
            input.current,
          ) as unknown as React.PointerEvent<HTMLInputElement>;
          options.onPointerUpCapture?.(forwarded);
          options.onPointerUp?.(forwarded);
        }
        setDragging(false);
      }}
      onPointerCancelCapture={(event) => {
        if (input.current && !(event.target as Element).closest('button')) {
          const forwarded = forwardInputEvent(
            event,
            input.current,
          ) as unknown as React.PointerEvent<HTMLInputElement>;
          options.onPointerCancelCapture?.(forwarded);
          options.onPointerCancel?.(forwarded);
        }
        cancelGesture();
      }}
      onTouchCancelCapture={cancelGesture}
    >
      <div data-slot="slider-header" className="mp-liquid-slider-heading">
        <BaseSlider.Label className={hideLabel ? 'mp-liquid-sr-only' : 'mp-liquid-slider-label'}>
          {label}
        </BaseSlider.Label>
        {showValue && (
          <output data-slot="slider-value" className="mp-liquid-slider-value" aria-hidden="true">
            {formattedValue}
          </output>
        )}
      </div>
      <div
        className="mp-liquid-slider-surface"
        ref={surfaceRef}
        style={
          {
            '--mp-grab-x': paintX(visualThumbX) + 'px',
            '--mp-grab-size': 2 * thumbRadius + 'px',
            '--mp-stop-x': paintX(visualTargetX) + 'px',
            '--mp-stop-size': 2 * stopRadius + 'px',
          } as React.CSSProperties
        }
      >
        <svg
          className="mp-liquid-slider-art"
          data-merged={meet === 1 ? '' : undefined}
          viewBox={`0 0 ${width} 68`}
          aria-hidden="true"
          focusable="false"
        >
          <rect
            x={rightToLeft ? width - targetX : left}
            y="19"
            width={Math.max(0, targetX - left)}
            height="30"
            rx="15"
            fill="var(--mp-accent)"
          />
          <FusionPair
            x1={paintX(visualThumbX)}
            y1={34}
            r1={thumbRadius}
            x2={paintX(visualTargetX)}
            y2={34}
            r2={stopRadius}
            radius={radius * 0.8}
            fill="var(--mp-text)"
          />
        </svg>
        <span
          className="mp-liquid-slider-stop-icon"
          style={{ left: paintX(visualTargetX), opacity: maxIcon == null && disabled ? 0.5 : undefined }}
          aria-hidden="true"
        >
          {maxIcon == null ? <Icon name="infinity" size={18} strokeWidth={2.25} /> : maxIcon}
        </span>
        <BaseSlider.Control data-slot="slider-control" className="mp-liquid-slider-control">
          <BaseSlider.Track data-slot="slider-track" className="mp-liquid-slider-track">
            <BaseSlider.Thumb
              data-slot="slider-thumb"
              className="mp-liquid-slider-thumb"
              aria-valuetext={valueText}
              aria-label={options['aria-label']}
              aria-labelledby={options['aria-labelledby']}
              aria-describedby={options['aria-describedby']}
              tabIndex={options.tabIndex}
              inputRef={setInput}
              onFocus={options.onFocus}
              onBlur={options.onBlur}
              onKeyDown={options.onKeyDown}
              render={(props) => <div {...props}>{withInputAttributes(props.children, inputAttributes)}</div>}
            >
              {/* Keep the shortcut at the physical stop. Once joined, let the
                  thumb measure the grab offset so the whole disk can drag. */}
              <Tooltip content={maxActionLabel ?? `Set ${label} to maximum`}>
                <button
                  type="button"
                  className="mp-liquid-slider-stop"
                  style={{ left: (rightToLeft ? -1 : 1) * (targetX - (left + (right - left) * fraction)) }}
                  aria-label={maxActionLabel ?? `Set ${label} to maximum`}
                  disabled={disabled}
                  onPointerDown={(event) => {
                    draggingFromStop.current = current === end;
                    if (!draggingFromStop.current) event.stopPropagation();
                  }}
                  onTouchStart={(event) => {
                    if (current !== end) event.stopPropagation();
                  }}
                  onClick={(event) => {
                    if (
                      current === end ||
                      (event.detail > 0 && (pointerCancelled.current || draggingFromStop.current))
                    )
                      return;
                    pointerStart.current = null;
                    setDragging(false);
                    update(end);
                    onValueCommitted?.(end);
                  }}
                />
              </Tooltip>
            </BaseSlider.Thumb>
          </BaseSlider.Track>
        </BaseSlider.Control>
      </div>
      {(startLabel != null || endLabel != null) && (
        <div className="mp-liquid-slider-ends">
          <span>{startLabel}</span>
          <span>{endLabel}</span>
        </div>
      )}
    </BaseSlider.Root>
  );
  return <DirectionProvider direction={direction}>{control}</DirectionProvider>;
}
