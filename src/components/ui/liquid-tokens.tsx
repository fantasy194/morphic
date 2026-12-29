'use client';

import * as React from 'react';
import { AdjacentBridge, shareRow, useAdjacentLayout } from '../../primitives/adjacent-material.js';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { useFormReset } from '../../hooks/form-state.js';
import { FieldLabel } from './field-label.js';
import { Icon } from '../../primitives/icon.js';
import { useHeightSpring } from '../../motion/height-spring.js';
import { useMotion, useSpring } from '../../motion/provider.js';
import { cn } from '../../lib/utils.js';
import { MaterialOutline } from '../../primitives/material-outline.js';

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
  /** Single characters that commit a batch when typed or pasted. Newlines in pasted text use the first separator. */
  separators?: readonly string[];
  /** Parse each candidate before proposing the whole batch. An error preserves the complete draft. */
  parseToken?: (draft: string) => { value: string } | { error: string };
  hint?: React.ReactNode;
  /** Optional visible indicator when the collection is required. */
  requiredIndicator?: React.ReactNode;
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
const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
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
    <span
      data-slot="liquid-token"
      data-mp-token=""
      data-present={entry.present ? 'true' : 'false'}
      className="mp-liquid-token mp:relative mp:inline-flex mp:items-center mp:max-w-full mp:min-h-control-sm mp:text-foreground mp:text-copy mp:leading-control"
    >
      <span
        data-slot="liquid-token-paint"
        className="mp-liquid-token__paint mp:absolute mp:z-0 mp:inset-0 mp:pointer-events-none"
        aria-hidden="true"
        style={{ transform: `scale(${progress})`, opacity: progress }}
      />
      <span
        data-slot="liquid-token-content"
        className="mp-liquid-token__content mp:relative mp:z-1 mp:inline-flex mp:items-center mp:gap-1.5 mp:min-w-0 mp:max-w-full mp:min-h-control-sm mp:pl-3"
        aria-hidden={!entry.present || undefined}
        style={{ opacity: entry.present ? 1 : 0 }}
      >
        <span
          data-slot="liquid-token-label"
          className="mp-liquid-token__label mp:min-w-0 mp:overflow-hidden mp:text-ellipsis mp:whitespace-nowrap"
        >
          {entry.value}
        </span>
        {!readOnly && (
          <button
            data-slot="liquid-token-remove"
            className="mp:relative mp:grid mp:flex-[0_0_36px] mp:place-items-center mp:w-control-sm mp:h-control-sm mp:p-0 mp:cursor-pointer"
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
            <Icon name="x" size={14} />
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
    separators = [],
    parseToken,
    hint,
    requiredIndicator,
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
    onPaste,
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
  const [draftError, setDraftError] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const [pulse, setPulse] = React.useState<string | null>(null);
  const pending = React.useRef<{ tags: string[]; draft: string } | null>(null);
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
  const errorId = `${inputId}-error`;
  const motion = useMotion();
  const identified = identify(selected);
  const indexByKey = new Map(identified.map((item, index) => [item.key, index]));
  const signature = JSON.stringify(identified);
  const rowSignature = JSON.stringify(entries.map((entry) => [entry.key, entry.present]));
  const layout = useAdjacentLayout(row, {
    selector: ':scope > [data-mp-token]',
    revision: rowSignature,
    animatedParent: true,
  });
  const viewportHeight = useHeightSpring(layout.height || undefined);
  const hasOptions = options.length > 0;
  const matches = options.filter(
    (option) =>
      !selected.some((tag) => normalize(tag) === normalize(option)) &&
      normalize(option).includes(normalize(draft)),
  );
  const showList = hasOptions && open && matches.length > 0 && !disabled && !readOnly;
  const description =
    [describedBy, hint != null && hint !== false && hint !== '' ? hintId : null, draftError ? errorId : null]
      .filter(Boolean)
      .join(' ') || undefined;
  React.useImperativeHandle(forwardedRef, () => input.current as HTMLInputElement, []);

  useLayout(() => {
    input.current?.setCustomValidity(
      draftError || (required && selected.length === 0 ? requiredMessage : ''),
    );
  }, [draftError, required, selected.length, requiredMessage]);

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
    if (
      pending.current &&
      pending.current.tags.every((tag) => selected.some((item) => normalize(item) === normalize(tag)))
    ) {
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
      setDraftError('');
      setOpen(false);
      setActive(-1);
    },
  );

  const update = (next: string[]) => {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
  };
  // Restrict separators to printable single characters so a rejected paste can
  // always remain editable in the native single-line input.
  const delimiters = separators.filter(
    (separator) => Array.from(separator).length === 1 && !/[\r\n]/.test(separator),
  );
  const add = (candidate: string, submitted = draft, batch = false) => {
    if (disabled || readOnly) return false;
    const pieces =
      batch && delimiters.length
        ? Array.from(candidate).reduce<string[]>(
            (parts, character) => {
              if (delimiters.includes(character)) parts.push('');
              else parts[parts.length - 1] += character;
              return parts;
            },
            [''],
          )
        : [candidate];
    const tags: string[] = [];
    for (const piece of pieces) {
      const text = piece.trim();
      if (!text) continue;
      const parsed = parseToken?.(text) ?? { value: text };
      if ('error' in parsed) {
        pending.current = null;
        setDraftError(parsed.error || 'Invalid value.');
        return false;
      }
      const tag = parsed.value.trim();
      if (!tag) continue;
      if (!allowCustom && !options.some((item) => normalize(item) === normalize(tag))) return false;
      if ([...selected, ...tags].some((item) => normalize(item) === normalize(tag))) continue;
      tags.push(tag);
    }
    if (!tags.length) return false;
    setDraftError('');
    pending.current = { tags, draft: submitted };
    update([...selected, ...tags]);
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
      data-slot="liquid-tokens"
      className={cn(
        'mp-liquid-tokens mp:relative mp:grid mp:gap-[0.45rem] mp:w-full mp:min-w-0 mp:text-foreground mp:font-control',
        className,
      )}
      style={cornerStyle(motion.superellipse)}
      data-mp-reduced={motion.reducedMotion ? 'true' : undefined}
    >
      <FieldLabel
        className="mp-field__label"
        htmlFor={inputId}
        required={required}
        requiredIndicator={requiredIndicator}
      >
        {label}
      </FieldLabel>
      <div
        data-slot="liquid-tokens-field"
        className="mp-liquid-tokens__field mp:relative mp:box-border mp:min-w-0 mp:p-[7px] mp:bg-secondary"
        data-disabled={disabled ? '' : undefined}
      >
        <MaterialOutline className="mp-liquid-tokens__outline" radius={16} exponent={motion.superellipse} />
        <div
          data-slot="liquid-tokens-viewport"
          className="mp-liquid-tokens__viewport"
          style={{ height: viewportHeight }}
        >
          <div
            ref={row}
            data-slot="liquid-tokens-row"
            className="mp-liquid-tokens__row mp:relative mp:isolate mp:flex mp:items-center mp:flex-wrap mp:gap-1.5 mp:min-w-0"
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
                  if (!entry.present || !next.present || !shareRow(a, b)) return null;
                  return (
                    <AdjacentBridge
                      key={JSON.stringify([entry.key, next.key])}
                      a={a}
                      b={b}
                      attributes={{ 'data-mp-token-bridge': '' }}
                      fill="var(--mp-token-material, var(--mp-soft))"
                      enterFromZero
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
              data-slot="liquid-tokens-input"
              {...inputProps}
              ref={input}
              id={inputId}
              form={form}
              value={draft}
              disabled={disabled}
              readOnly={readOnly}
              required={required && selected.length === 0}
              aria-required={required || inputProps['aria-required'] || undefined}
              className="mp-liquid-tokens__input mp:relative mp:z-1 mp:box-border mp:w-0 mp:min-h-control-sm mp:m-0 mp:px-2 mp:py-1.5 mp:bg-transparent mp:text-foreground"
              aria-describedby={description}
              aria-invalid={draftError ? true : inputProps['aria-invalid']}
              role={hasOptions ? 'combobox' : undefined}
              aria-autocomplete={hasOptions ? 'list' : undefined}
              aria-expanded={hasOptions ? showList : undefined}
              aria-controls={showList ? listId : undefined}
              aria-activedescendant={
                showList && active >= 0 && active < matches.length ? `${listId}-${active}` : undefined
              }
              onChange={(event) => {
                setDraft(event.currentTarget.value);
                setDraftError('');
                setOpen(true);
                setActive(-1);
              }}
              onPaste={(event) => {
                onPaste?.(event);
                if (event.defaultPrevented || composing.current || disabled || readOnly || !delimiters.length)
                  return;
                const pasted = event.clipboardData.getData('text').replace(/\r\n?|\n/g, delimiters[0]);
                if (!delimiters.some((delimiter) => pasted.includes(delimiter))) return;
                event.preventDefault();
                const start = event.currentTarget.selectionStart ?? draft.length;
                const end = event.currentTarget.selectionEnd ?? start;
                const next = draft.slice(0, start) + pasted + draft.slice(end);
                setDraft(next);
                setOpen(false);
                setActive(-1);
                add(next, next, true);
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
                  const selectedOption = showList && active >= 0 && active < matches.length;
                  add(selectedOption ? matches[active] : draft, draft, !selectedOption);
                } else if (
                  delimiters.includes(event.key) &&
                  !event.ctrlKey &&
                  !event.metaKey &&
                  !event.altKey &&
                  !disabled &&
                  !readOnly
                ) {
                  event.preventDefault();
                  const start = event.currentTarget.selectionStart ?? draft.length;
                  const end = event.currentTarget.selectionEnd ?? start;
                  const next = draft.slice(0, start) + event.key + draft.slice(end);
                  setDraft(next);
                  add(next, next, true);
                } else if (event.key === 'Backspace' && !draft && selected.length) {
                  event.preventDefault();
                  remove(selected.length - 1);
                }
              }}
            />
          </div>
        </div>
        {showList && (
          <div className="mp-liquid-tokens__options-frame mp:absolute mp:z-[5] mp:left-0 mp:w-full">
            <ul
              id={listId}
              data-slot="liquid-tokens-options"
              role="listbox"
              aria-label={suggestionsLabel}
              className="mp-liquid-tokens__options mp:relative mp:box-border mp:w-full mp:max-h-[12rem] mp:overflow-auto mp:m-0 mp:p-1.5 mp:list-none mp:bg-popover"
            >
              {matches.map((option, index) => (
                <li
                  data-slot="liquid-tokens-option"
                  className="mp:min-h-control-sm mp:px-2.5 mp:py-2 mp:cursor-pointer"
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
            <MaterialOutline
              className="mp-liquid-tokens__options-outline"
              radius={16}
              exponent={motion.superellipse}
            />
          </div>
        )}
      </div>
      {hint != null && hint !== false && hint !== '' && (
        <div className="mp-field__hint" id={hintId}>
          {hint}
        </div>
      )}
      {draftError && (
        <div
          data-slot="liquid-tokens-error"
          className="mp-liquid-tokens__error mp:px-1 mp:text-destructive mp:text-label"
          id={errorId}
          role="alert"
        >
          {draftError}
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
