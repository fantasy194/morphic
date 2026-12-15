'use client';

import * as React from 'react';
import { fillet } from './core/index.js';
import { cornerStyle } from './corners.js';
import { useFormReset } from './form-state.js';
import { FilletPaint } from './joint-paint.js';
import { useHeightSpring } from './height-spring.js';
import { useMotion, useSpring } from './motion.js';

export interface LiquidTokensProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'children' | 'defaultValue' | 'onChange' | 'size' | 'type' | 'value'
> {
  /** Visible label for the tag editor. */
  label: React.ReactNode;
  /** Tags supplied by the host. Every tag should be unique. */
  value?: readonly string[];
  /** Initial tags for an uncontrolled editor. */
  defaultValue?: readonly string[];
  onValueChange?: (value: string[]) => void;
  /** Optional suggestions, filtered against the draft and existing tags. */
  options?: readonly string[];
  /** Allow a draft that is not among the suggestions. Defaults to true. */
  allowCustom?: boolean;
  hint?: React.ReactNode;
  /** Message used by native form validation when no tag has been added. */
  requiredMessage?: string;
  removeLabel?: (tag: string) => string;
  suggestionsLabel?: string;
}

interface Entry {
  key: string;
  value: string;
  present: boolean;
}
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
interface Layout {
  width: number;
  height: number;
  rects: Rect[];
}

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const initialLayout: Layout = { width: 0, height: 0, rects: [] };
const normalize = (tag: string) => tag.trim().toLocaleLowerCase();

// Occurrence counts keep rendering deterministic even if a controlled host
// temporarily supplies duplicate values. User-created tags remain unique.
function identify(values: readonly string[]) {
  const counts = new Map<string, number>();
  return values.map((value) => {
    const count = counts.get(value) ?? 0;
    counts.set(value, count + 1);
    return { value, key: JSON.stringify([value, count]) };
  });
}

function sameLayout(a: Layout, b: Layout) {
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.rects.length === b.rects.length &&
    a.rects.every((rect, i) => {
      const next = b.rects[i];
      return (
        rect.x === next.x && rect.y === next.y && rect.width === next.width && rect.height === next.height
      );
    })
  );
}

function useTokenLayout(root: React.RefObject<HTMLDivElement | null>, revision: string) {
  const [layout, setLayout] = React.useState<Layout>(initialLayout);
  useLayout(() => {
    const group = root.current;
    if (!group) return;
    const view = group.ownerDocument.defaultView;
    let pending = 0;
    let disposed = false;
    const tokens = Array.from(group.querySelectorAll<HTMLElement>(':scope > [data-mp-token]'));
    const measure = () => {
      pending = 0;
      if (disposed) return;
      const box = group.getBoundingClientRect();
      const rects = tokens.map((token) => {
        const rect = token.getBoundingClientRect();
        return { x: rect.left - box.left, y: rect.top - box.top, width: rect.width, height: rect.height };
      });
      const next = { width: box.width, height: box.height, rects };
      setLayout((current) => (sameLayout(current, next) ? current : next));
    };
    const schedule = () => {
      if (!disposed && view && !pending) pending = view.requestAnimationFrame(measure);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(group);
    tokens.forEach((token) => observer?.observe(token));
    const mutations = typeof MutationObserver === 'undefined' ? null : new MutationObserver(schedule);
    for (let node: Element | null = group; node; node = node.parentElement) {
      // The viewport follows the spring. Its size never changes the row's natural height.
      if (node === group.parentElement) continue;
      mutations?.observe(node, { attributes: true, attributeFilter: ['dir', 'class', 'style'] });
    }
    view?.addEventListener('resize', schedule);
    group.ownerDocument.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      disposed = true;
      observer?.disconnect();
      mutations?.disconnect();
      view?.removeEventListener('resize', schedule);
      if (pending && view) view.cancelAnimationFrame(pending);
    };
  }, [root, revision]);
  return layout;
}

function TokenBridge({ a, b, active }: { a: Rect; b: Rect; active: boolean }) {
  const { radius, fusionBlur } = useMotion();
  const progress = clamp01(useSpring(active ? 1 : 0, { from: 0 }));
  const left = a.x <= b.x ? a : b;
  const right = a.x <= b.x ? b : a;
  const r1 = left.height / 2;
  const r2 = right.height / 2;
  const x1 = left.x + left.width - r1;
  const x2 = right.x + r2;
  const y1 = left.y + r1;
  const y2 = right.y + r2;
  const bridge = fillet(x1, y1, r1, x2, y2, r2, radius * progress);
  if (!bridge) return null;
  return (
    <FilletPaint
      data-mp-token-bridge=""
      bridge={bridge}
      first={{ x: x1, y: y1 }}
      second={{ x: x2, y: y2 }}
      blur={fusionBlur}
      release={1 - progress}
      fill="var(--mp-token-material, var(--mp-soft))"
    />
  );
}

function Token({
  entry,
  disabled,
  readOnly,
  removeLabel,
  onRemove,
  onExit,
}: {
  entry: Entry;
  disabled: boolean;
  readOnly: boolean;
  removeLabel: (value: string) => string;
  onRemove: () => void;
  onExit: () => void;
}) {
  // The new body is full-sized when the neck grows, so both contact points
  // remain tangent. On removal only the material contracts.
  const progress = clamp01(useSpring(entry.present ? 1 : 0, { immediate: entry.present }));
  const [hovered, setHovered] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const hoverProgress = clamp01(useSpring(hovered ? 1 : 0));
  const pressProgress = clamp01(useSpring(pressed ? 1 : 0));
  React.useEffect(() => {
    if (disabled || !entry.present) {
      setPressed(false);
      setHovered(false);
    }
  }, [disabled, entry.present]);
  React.useEffect(() => {
    if (!entry.present && progress < 0.01) onExit();
  }, [entry.present, progress, onExit]);
  return (
    <span data-mp-token="" data-present={entry.present ? 'true' : 'false'} className="mp-liquid-token">
      <span
        className="mp-liquid-token__paint"
        aria-hidden="true"
        style={{ transform: `scale(${progress})`, opacity: progress }}
      />
      <span
        className="mp-liquid-token__content"
        aria-hidden={!entry.present || undefined}
        style={{ opacity: entry.present ? 1 : 0 }}
      >
        <span className="mp-liquid-token__label">{entry.value}</span>
        {!readOnly && (
          <button
            type="button"
            disabled={disabled || !entry.present}
            tabIndex={entry.present ? undefined : -1}
            aria-hidden={!entry.present || undefined}
            aria-label={removeLabel(entry.value)}
            style={
              {
                '--mp-action-hover': hoverProgress,
                '--mp-action-press': pressProgress,
              } as React.CSSProperties
            }
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch') setHovered(true);
            }}
            onPointerLeave={() => {
              setHovered(false);
              setPressed(false);
            }}
            onPointerDown={(event) => {
              if (event.button === 0) setPressed(true);
            }}
            onPointerUp={() => setPressed(false)}
            onPointerCancel={() => setPressed(false)}
            onKeyDown={(event) => {
              if (event.key === ' ' || event.key === 'Enter') setPressed(true);
            }}
            onKeyUp={() => setPressed(false)}
            onBlur={() => setPressed(false)}
            onClick={onRemove}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              <path d="m4 4 8 8M12 4l-8 8" />
            </svg>
          </button>
        )}
      </span>
    </span>
  );
}

/** A tag editor whose material briefly joins the newest accepted neighbor. */
export const LiquidTokens = React.forwardRef<HTMLInputElement, LiquidTokensProps>(function LiquidTokens(
  {
    label,
    value,
    defaultValue = [],
    onValueChange,
    options = [],
    allowCustom = true,
    hint,
    requiredMessage = 'Add at least one tag.',
    removeLabel = (tag) => `Remove ${tag}`,
    suggestionsLabel = 'Suggestions',
    className,
    disabled = false,
    readOnly = false,
    name,
    form,
    id,
    required,
    onKeyDown,
    onFocus,
    onBlur,
    onCompositionStart,
    onCompositionEnd,
    'aria-describedby': describedBy,
    ...inputProps
  },
  forwardedRef,
) {
  const initial = React.useRef([...defaultValue]);
  const [internal, setInternal] = React.useState<string[]>(initial.current);
  const selected = value === undefined ? internal : value;
  const initialEntries = () => identify(selected).map((item) => ({ ...item, present: true }));
  const [entries, setEntries] = React.useState<Entry[]>(initialEntries);
  const [draft, setDraft] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const [pulse, setPulse] = React.useState<string | null>(null);
  const pending = React.useRef<{ tag: string; draft: string } | null>(null);
  const previous = React.useRef(identify(selected));
  const pulseTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const composing = React.useRef(false);
  const root = React.useRef<HTMLDivElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const row = React.useRef<HTMLDivElement>(null);
  const generated = React.useId();
  const inputId = id ?? generated;
  const listId = `${inputId}-suggestions`;
  const hintId = `${inputId}-hint`;
  const motion = useMotion();
  const identified = identify(selected);
  const indexByKey = new Map(identified.map((item, index) => [item.key, index]));
  const signature = JSON.stringify(identified);
  const rowSignature = JSON.stringify(entries.map((entry) => [entry.key, entry.present]));
  const layout = useTokenLayout(row, rowSignature);
  const viewportHeight = useHeightSpring(layout.height || undefined);
  const hasOptions = options.length > 0;
  const matches = options.filter(
    (option) =>
      !selected.some((tag) => normalize(tag) === normalize(option)) &&
      normalize(option).includes(normalize(draft)),
  );
  const showList = hasOptions && open && matches.length > 0 && !disabled && !readOnly;
  const description =
    [describedBy, hint != null && hint !== false && hint !== '' ? hintId : null].filter(Boolean).join(' ') ||
    undefined;
  React.useImperativeHandle(forwardedRef, () => input.current as HTMLInputElement, []);

  useLayout(() => {
    input.current?.setCustomValidity(required && selected.length === 0 ? requiredMessage : '');
  }, [required, selected.length, requiredMessage]);

  useLayout(() => {
    const next = identify(selected);
    const old = previous.current;
    const oldKeys = new Set(old.map((item) => item.key));
    const nextKeys = new Set(next.map((item) => item.key));
    const added = next.find((item) => !oldKeys.has(item.key));
    if (added && !motion.reducedMotion) {
      setPulse(added.key);
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
      // Let slower materials establish their connection before the release.
      const hold = Math.min(900, Math.max(220, 220 * Math.sqrt(320 / motion.stiffness)));
      pulseTimer.current = setTimeout(() => setPulse(null), hold);
    } else if (motion.reducedMotion) setPulse(null);
    setEntries((current) => {
      const byKey = new Map(current.map((entry) => [entry.key, entry]));
      const result: Entry[] = next.map((item) => {
        const existing = byKey.get(item.key);
        return existing ? { ...existing, present: true } : { ...item, present: true };
      });
      current.forEach((entry, index) => {
        if (!nextKeys.has(entry.key))
          result.splice(Math.min(index, result.length), 0, { ...entry, present: false });
      });
      const unchanged =
        result.length === current.length &&
        result.every((entry, i) => entry.key === current[i].key && entry.present === current[i].present);
      return unchanged ? current : result;
    });
    if (pending.current && selected.some((tag) => normalize(tag) === normalize(pending.current!.tag))) {
      const submitted = pending.current.draft;
      setDraft((current) => (current === submitted ? '' : current));
      pending.current = null;
      setOpen(false);
      setActive(-1);
    }
    previous.current = next;
    // The serialized values avoid treating a fresh equivalent array as a new event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, motion.reducedMotion, motion.stiffness]);

  React.useEffect(
    () => () => {
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
    },
    [],
  );
  useFormReset(
    root,
    form,
    () => {},
    () => {
      if (value === undefined) setInternal(initial.current);
      pending.current = null;
      setDraft('');
      setOpen(false);
      setActive(-1);
    },
  );

  const update = (next: string[]) => {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };
  const add = (candidate: string) => {
    const tag = candidate.trim();
    if (!tag || disabled || readOnly) return false;
    if (selected.some((item) => normalize(item) === normalize(tag))) return false;
    if (!allowCustom && !options.some((item) => normalize(item) === normalize(tag))) return false;
    pending.current = { tag, draft };
    update([...selected, tag]);
    return true;
  };
  const remove = (index: number) => {
    if (disabled || readOnly) return;
    pending.current = null;
    update(selected.filter((_, i) => i !== index));
    input.current?.focus();
  };
  const optionChosen = (option: string) => {
    add(option);
    input.current?.focus();
  };

  return (
    <div
      ref={root}
      className={['mp-liquid-tokens', className].filter(Boolean).join(' ')}
      style={cornerStyle(motion.superellipse)}
      data-mp-reduced={motion.reducedMotion ? 'true' : undefined}
    >
      <label className="mp-field__label" htmlFor={inputId}>
        {label}
      </label>
      <div className="mp-liquid-tokens__field" data-disabled={disabled ? '' : undefined}>
        <div className="mp-liquid-tokens__viewport" style={{ height: viewportHeight }}>
          <div
            ref={row}
            className="mp-liquid-tokens__row"
            style={{ columnGap: Math.min(6, Math.max(0, motion.radius * 0.65)) }}
          >
            {layout.width > 0 && layout.rects.length === entries.length && (
              <svg
                className="mp-liquid-tokens__bridges"
                viewBox={`0 0 ${layout.width} ${layout.height}`}
                aria-hidden="true"
                focusable="false"
              >
                {entries.slice(0, -1).map((entry, index) => {
                  const next = entries[index + 1];
                  const a = layout.rects[index];
                  const b = layout.rects[index + 1];
                  if (
                    !entry.present ||
                    !next.present ||
                    Math.abs(a.y + a.height / 2 - b.y - b.height / 2) >= 1
                  )
                    return null;
                  return (
                    <TokenBridge
                      key={JSON.stringify([entry.key, next.key])}
                      a={a}
                      b={b}
                      active={pulse === entry.key || pulse === next.key}
                    />
                  );
                })}
              </svg>
            )}
            {entries.map((entry) => {
              const index = indexByKey.get(entry.key) ?? -1;
              return (
                <Token
                  key={entry.key}
                  entry={entry}
                  disabled={disabled}
                  readOnly={readOnly}
                  removeLabel={removeLabel}
                  onRemove={() => {
                    if (index >= 0) remove(index);
                  }}
                  onExit={() =>
                    setEntries((current) => current.filter((item) => item.key !== entry.key || item.present))
                  }
                />
              );
            })}
            <input
              {...inputProps}
              ref={input}
              id={inputId}
              form={form}
              value={draft}
              disabled={disabled}
              readOnly={readOnly}
              required={required && selected.length === 0}
              className="mp-liquid-tokens__input"
              aria-describedby={description}
              role={hasOptions ? 'combobox' : undefined}
              aria-autocomplete={hasOptions ? 'list' : undefined}
              aria-expanded={hasOptions ? showList : undefined}
              aria-controls={showList ? listId : undefined}
              aria-activedescendant={
                showList && active >= 0 && active < matches.length ? `${listId}-${active}` : undefined
              }
              onChange={(event) => {
                setDraft(event.currentTarget.value);
                setOpen(true);
                setActive(-1);
              }}
              onFocus={(event) => {
                if (hasOptions) setOpen(true);
                onFocus?.(event);
              }}
              onBlur={(event) => {
                if (!root.current?.contains(event.relatedTarget)) {
                  setOpen(false);
                  setActive(-1);
                }
                onBlur?.(event);
              }}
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
                  composing.current ||
                  event.nativeEvent.isComposing ||
                  event.keyCode === 229
                )
                  return;
                if (event.key === 'Escape' && showList) {
                  event.preventDefault();
                  setOpen(false);
                  setActive(-1);
                } else if (event.key === 'ArrowDown' && hasOptions && matches.length) {
                  event.preventDefault();
                  setOpen(true);
                  setActive((index) => Math.min(index + 1, matches.length - 1));
                } else if (event.key === 'ArrowUp' && showList) {
                  event.preventDefault();
                  setActive((index) => Math.max(index - 1, 0));
                } else if (
                  event.key === 'Enter' &&
                  (draft.trim() || (showList && active >= 0 && active < matches.length))
                ) {
                  event.preventDefault();
                  add(showList && active >= 0 && active < matches.length ? matches[active] : draft);
                } else if (event.key === 'Backspace' && !draft && selected.length) {
                  event.preventDefault();
                  remove(selected.length - 1);
                }
              }}
            />
          </div>
        </div>
        {showList && (
          <ul id={listId} role="listbox" aria-label={suggestionsLabel} className="mp-liquid-tokens__options">
            {matches.map((option, index) => (
              <li
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                key={JSON.stringify([option, index])}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => optionChosen(option)}
              >
                {option}
              </li>
            ))}
          </ul>
        )}
      </div>
      {hint != null && hint !== false && hint !== '' && (
        <div className="mp-field__hint" id={hintId}>
          {hint}
        </div>
      )}
      {name &&
        selected.map((tag, index) => (
          <input
            key={JSON.stringify([tag, index])}
            type="hidden"
            name={name}
            form={form}
            value={tag}
            disabled={disabled}
          />
        ))}
    </div>
  );
});
