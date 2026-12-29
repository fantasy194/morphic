'use client';

import { useMorphicDensity } from '../../../primitives/density.js';
import * as React from 'react';
import { Select as BaseSelect } from '@base-ui/react/select';
import { Button } from '../button.js';
import { Input } from '../input/input.js';
import { Icon } from '../../../primitives/icon.js';
import { cornerStyle } from '../../../lib/geometry/corners.js';
import { useFormReset } from '../../../hooks/form-state.js';
import { useMotion, useSpring } from '../../../motion/provider.js';
import { feedbackKeyboard } from '../../../motion/feedback.js';
import { usePortalSettings } from '../../../hooks/portal-settings.js';

import { SharedElement, SharedLayout } from '../../../motion/layout.js';
import { ChoiceSurface, FieldSurface, gap, ramp } from '../../../primitives/choice-surface.js';
import { cursorError, useSelectOptions } from './select-options.js';
import { useSheetWidth } from '../../../hooks/sheet-width.js';
import { cva } from 'class-variance-authority';
import { cn } from '../../../lib/utils.js';

const selectTriggerVariants = cva(
  'mp-select-trigger mp:relative mp:box-border mp:flex mp:items-center mp:text-start mp:gap-[10px] mp:cursor-pointer mp:select-none mp:w-full mp:py-0 mp:pe-0',
  {
    variants: {
      size: {
        default: 'mp:h-[48px] mp:ps-[17px] mp:text-[14px]',
        compact: 'mp:h-[36px] mp:ps-[12px] mp:text-[13px]',
      },
    },
    defaultVariants: { size: 'default' },
  },
);
const selectItemClass =
  'mp-select-item mp:relative mp:box-border mp:flex mp:items-center mp:text-start mp:gap-[10px] mp:cursor-pointer mp:select-none mp:min-h-[44px] mp:px-[11px] mp:py-[8px] mp:text-[14px]';
const selectNameClass = 'mp-select-name mp:relative mp:whitespace-nowrap mp:overflow-hidden mp:text-ellipsis';
const selectListClass = 'mp-select-list mp:relative mp:isolate mp:box-border mp:overflow-y-auto mp:p-[6px]';
const selectStatusClass =
  'mp-select-status mp:flex mp:items-center mp:justify-between mp:gap-[8px] mp:px-[14px] mp:py-[9px] mp:text-[13px]';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

// Floating UI updates --available-height while observing the positioner. If
// that value immediately changes the positioner's own height, a side flip can
// invalidate the same observer delivery. Apply the latest limit next frame.
function useAvailableHeight(positioner: HTMLElement | null, open: boolean) {
  const refresh = React.useRef<() => void>(() => {});
  useLayout(() => {
    if (!open || !positioner) return;
    const view = positioner.ownerDocument.defaultView;
    if (!view) return;
    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = view.requestAnimationFrame(() => {
        frame = 0;
        if (!positioner.isConnected) return;
        const height = view.getComputedStyle(positioner).getPropertyValue('--available-height').trim();
        if (height && positioner.style.getPropertyValue('--mp-stable-available-height') !== height) {
          positioner.style.setProperty('--mp-stable-available-height', height);
        }
      });
    };
    refresh.current = schedule;
    const mutations =
      typeof view.MutationObserver === 'undefined' ? null : new view.MutationObserver(schedule);
    mutations?.observe(positioner, { attributes: true, attributeFilter: ['style', 'data-side'] });
    const resize =
      !mutations && typeof view.ResizeObserver !== 'undefined' ? new view.ResizeObserver(schedule) : null;
    resize?.observe(positioner);
    view.addEventListener('resize', schedule);
    schedule();
    return () => {
      refresh.current = () => {};
      mutations?.disconnect();
      resize?.disconnect();
      view.removeEventListener('resize', schedule);
      view.cancelAnimationFrame(frame);
    };
  }, [positioner, open]);
  // Keep the fallback up to date if neither observer is available and the
  // host changes options without resizing the viewport.
  useLayout(() => {
    if (open) refresh.current();
  });
}

function ChevronIcon({ progress }: { progress: number }) {
  return (
    <Icon
      name="chevron-down"
      size={22}
      style={{ transform: `scaleY(${1 - 2 * progress})`, transformOrigin: 'center' }}
    />
  );
}

function CheckIcon() {
  return <Icon name="check" size={15} />;
}

export interface SelectItem {
  value: string;
  label: string;
  /** Decorative only. The option label stays available for typeahead. */
  icon?: React.ReactNode;
  disabled?: boolean;
  /** Additional local-search terms; not shown in the option label. */
  searchTerms?: string[];
}

export type SelectCursor = string | number | boolean;
export type SelectOptionsLoader = (request: {
  query: string;
  cursor?: SelectCursor;
  signal: AbortSignal;
}) => Promise<{ items: SelectItem[]; nextCursor?: SelectCursor }>;

export interface SelectMessages {
  search?: string;
  clear?: string;
  empty?: string;
  loading?: string;
  loadMore?: string;
  retry?: string;
  pageError?: string;
  apply?: string;
  cancel?: string;
  create?: (value: string) => string;
  limit?: (maximum: number) => string;
}

/** Classes for the field and its portalled choice surface. */
export interface SelectClassNames {
  root?: string;
  label?: string;
  trigger?: string;
  clear?: string;
  positioner?: string;
  popup?: string;
  panel?: string;
  search?: string;
  list?: string;
  item?: string;
  status?: string;
  actions?: string;
}

interface SelectCommonProps {
  label: string;
  items: SelectItem[];
  name?: string;
  form?: string;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  classNames?: SelectClassNames;
  /** Compact keeps the same material and behavior in dense toolbars. */
  size?: 'default' | 'compact';
  searchable?: boolean;
  clearable?: boolean;
  allowCustomValue?: boolean;
  /** Supplying a loader makes its pages authoritative for the visible list. */
  loadOptions?: SelectOptionsLoader;
  /** Change this when the loader's surrounding data scope changes. */
  loadKey?: string | number;
  searchDebounceMs?: number;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  renderOption?: (item: SelectItem) => React.ReactNode;
  renderValue?: (item: SelectItem) => React.ReactNode;
  messages?: SelectMessages;
}

export interface SelectProps extends SelectCommonProps {
  multiple?: false;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
}

export type SingleSelectProps = SelectProps;

export interface MultipleSelectProps extends SelectCommonProps {
  multiple: true;
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** In apply mode, dismissal discards the draft and Apply proposes it to the host. */
  selectionMode?: 'instant' | 'apply';
  maxValues?: number;
}

/** A labelled, form-compatible choice field, with optional search and multiple selection. */
export function Select(props: MultipleSelectProps): React.JSX.Element;
export function Select(props: SelectProps | MultipleSelectProps): React.JSX.Element;
export function Select(props: SelectProps): React.JSX.Element;
export function Select(props: SelectProps | MultipleSelectProps) {
  const {
    label,
    items,
    value,
    defaultValue,
    name,
    form,
    disabled,
    className,
    classNames,
    placeholder = 'Select an option',
    size: requestedSize,
    searchable = false,
    clearable = false,
    allowCustomValue = false,
    loadOptions,
    loadKey,
    searchDebounceMs = 250,
    loading = false,
    error,
    onRetry,
    renderOption,
    renderValue,
    messages = {},
  } = props;
  const size = useMorphicDensity(requestedSize);
  const multiple = props.multiple === true;
  const applyMode = multiple && props.selectionMode === 'apply';
  const maximum =
    multiple && props.maxValues !== undefined ? Math.max(0, Math.floor(props.maxValues)) : undefined;
  const searchEnabled = searchable || allowCustomValue || !!loadOptions;
  const enhanced = searchEnabled || multiple || clearable || loading || !!error;
  const controlSize = size === 'compact' ? 36 : 48;
  const offset = gap * (controlSize / 48);
  const [open, setOpen] = React.useState(false);
  const { reducedMotion, stiffness, superellipse } = useMotion();
  const initialValue = React.useRef<string | string[] | null>(
    multiple
      ? [...((defaultValue as string[] | undefined) ?? [])]
      : ((defaultValue as string | undefined) ?? null),
  );
  const [uncontrolled, setUncontrolled] = React.useState<string | string[] | null>(initialValue.current);
  const currentValue = value === undefined ? uncontrolled : value;
  const [draft, setDraft] = React.useState<string[]>([]);
  const [query, setQuery] = React.useState('');
  const searchRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const interacted = React.useRef(false);
  const retainedValues = Array.isArray(currentValue)
    ? [...currentValue, ...draft]
    : typeof currentValue === 'string'
      ? [currentValue, ...draft]
      : draft;
  const remote = useSelectOptions(open, query.trim(), loadKey, loadOptions, searchDebounceMs, retainedValues);
  const inputRef = React.useRef<HTMLInputElement>(null);
  useFormReset(
    inputRef,
    form,
    () => {
      const input = inputRef.current;
      if (!input) return;
      const next = value === undefined ? initialValue.current : value;
      const previous = input.value;
      if (multiple) return;
      input.defaultValue = typeof next === 'string' ? next : '';
      input.value = previous;
    },
    () => {
      const next = value === undefined ? initialValue.current : value;
      if (value === undefined) setUncontrolled(next);
      if (!multiple && inputRef.current) inputRef.current.value = typeof next === 'string' ? next : '';
      setDraft(Array.isArray(next) ? [...next] : []);
      setQuery('');
    },
  );

  function commit(next: string | string[]) {
    if (multiple) {
      const values = Array.isArray(next) ? next : [next];
      // A host may lower the limit below its current value. Let the user
      // remove values one at a time, while still rejecting additions.
      const acceptedCount = Array.isArray(currentValue) ? currentValue.length : 0;
      if (maximum !== undefined && values.length > maximum && values.length > acceptedCount) return;
      if (value === undefined) setUncontrolled(values);
      props.onValueChange?.(values);
    } else if (typeof next === 'string') {
      if (value === undefined) setUncontrolled(next);
      (props as SingleSelectProps).onValueChange?.(next);
    }
  }

  const actions = React.useRef<BaseSelect.Root.Actions>(null);
  const field = React.useRef<HTMLDivElement>(null);
  const popup = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const [positioner, setPositioner] = React.useState<HTMLDivElement | null>(null);
  useAvailableHeight(positioner, open);
  const portalSettings = usePortalSettings(trigger, open);
  const { width: sheetWidth, prepare: prepareSheetWidth } = useSheetWidth(trigger, open);
  useLayout(() => {
    // The sheet is retained for its return animation. Never leave keyboard
    // focus inside a subtree that has already left the accessibility tree.
    if (!open && popup.current?.contains(popup.current.ownerDocument.activeElement)) {
      field.current?.querySelector<HTMLButtonElement>('.mp-select-trigger')?.focus({ preventScroll: true });
    }
  }, [open]);
  // Pointer focus can defer a trigger press until the next frame. Escape
  // during that gap must cancel only the matching open request.
  const pendingPress = React.useRef<{ event: MouseEvent; canceled: boolean } | null>(null);
  // A pointer request accepted in a frame callback can still be waiting for
  // React to commit. Escape on the trigger must cover this interval too.
  const requestedOpen = React.useRef(false);
  // Some touch browsers omit the synthetic click on blank, non-interactive
  // surfaces. Finish an outside tap on pointerup, preserving scroll gestures.
  React.useEffect(() => {
    if (!open || !field.current) return;
    const doc = field.current.ownerDocument;
    let start: PointerEvent | undefined;
    const outside = (e: PointerEvent) => {
      const path = e.composedPath();
      return !path.includes(field.current!) && !path.includes(popup.current!);
    };
    const down = (e: PointerEvent) => {
      start = e.pointerType === 'touch' && e.isPrimary && outside(e) ? e : undefined;
    };
    const cancel = () => {
      start = undefined;
    };
    const up = (e: PointerEvent) => {
      if (
        start &&
        e.pointerId === start.pointerId &&
        outside(e) &&
        Math.hypot(start.clientX - e.clientX, start.clientY - e.clientY) < 8
      )
        actions.current?.close();
      cancel();
    };
    doc.addEventListener('pointerdown', down, true);
    doc.addEventListener('pointerup', up, true);
    doc.addEventListener('pointercancel', cancel, true);
    return () => {
      doc.removeEventListener('pointerdown', down, true);
      doc.removeEventListener('pointerup', up, true);
      doc.removeEventListener('pointercancel', cancel, true);
    };
  }, [open]);
  const closing = React.useRef(false);
  const progress = useSpring(open ? 1 : 0, { from: 0, stiffness: stiffness * 0.63 });
  const p = Math.min(1, Math.max(0, progress));
  React.useEffect(() => {
    if (!open && closing.current && (p < 0.001 || reducedMotion)) {
      closing.current = false;
      actions.current?.unmount();
    }
  }, [open, p, reducedMotion]);

  const selectedValues = React.useMemo(
    () =>
      multiple
        ? Array.isArray(currentValue)
          ? Array.from(new Set(currentValue))
          : []
        : typeof currentValue === 'string' && currentValue !== ''
          ? [currentValue]
          : [],
    [multiple, currentValue],
  );
  const activeValues = applyMode && open ? draft : selectedValues;
  const selectedItems = React.useMemo(
    () =>
      selectedValues.map(
        (selected) =>
          items.find((item) => item.value === selected) ??
          remote.items.find((item) => item.value === selected) ??
          remote.cache.get(selected) ?? { value: selected, label: selected },
      ),
    [selectedValues, items, remote.cache, remote.items],
  );
  const choice = selectedItems[0];
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleItems = React.useMemo(
    () =>
      loadOptions
        ? remote.items
        : items.filter(
            (item) =>
              !normalizedQuery ||
              [item.label, item.value, ...(item.searchTerms ?? [])].some((text) =>
                text.toLocaleLowerCase().includes(normalizedQuery),
              ),
          ),
    [loadOptions, remote.items, items, normalizedQuery],
  );
  const custom = query.trim();
  const canCreate =
    allowCustomValue &&
    custom !== '' &&
    ![...items, ...remote.items, ...selectedItems].some(
      (item) =>
        item.value.toLocaleLowerCase() === custom.toLocaleLowerCase() ||
        item.label.toLocaleLowerCase() === custom.toLocaleLowerCase(),
    );
  const displayedItems = React.useMemo(
    () =>
      canCreate
        ? [...visibleItems, { value: custom, label: messages.create?.(custom) ?? `Add “${custom}”` }]
        : visibleItems,
    [canCreate, visibleItems, custom, messages.create],
  );
  const rootItems = React.useMemo(
    () => [...items, ...remote.items, ...selectedItems],
    [items, remote.items, selectedItems],
  );
  const rootValue = multiple ? (applyMode && open ? draft : selectedValues) : (currentValue as string | null);
  const isLoading = loading || (!!loadOptions && remote.loading);
  const failure =
    error ||
    (!!loadOptions && (remote.error === cursorError ? (messages.pageError ?? cursorError) : remote.error)) ||
    '';
  const inputLabel = messages.search ?? 'Search options';
  const clearLabel = messages.clear ?? 'Clear selection';

  useLayout(() => {
    if (!open || !searchEnabled) return;
    // Base UI first places focus in the list; move it to the explicit search
    // field after the opening focus transaction has completed.
    const frame = requestAnimationFrame(() => {
      // Do not take focus back if a person already typed or moved to an item
      // while the opening focus transaction was still pending.
      if (!interacted.current) searchRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, searchEnabled]);

  const options = React.useMemo(
    () =>
      displayedItems.map((item, index) => (
        <BaseSelect.Item
          key={item.value}
          value={item.value}
          label={item.label}
          aria-label={item.label}
          disabled={
            item.disabled ||
            (multiple &&
              maximum !== undefined &&
              activeValues.length >= maximum &&
              !activeValues.includes(item.value))
          }
          className={cn(selectItemClass, classNames?.item)}
          data-slot="select-item"
          style={
            {
              '--mp-row': Math.min(index, 5),
              '--mp-reverse-row': Math.min(displayedItems.length - 1 - index, 5),
            } as React.CSSProperties
          }
          render={(props, state) => (
            <div {...props}>
              {state.highlighted && !state.disabled && (
                <SharedElement aria-hidden="true" layoutId="option" className="mp-select-highlight" />
              )}
              {props.children}
            </div>
          )}
        >
          {item.icon && (
            <span className="mp-select-glyph" aria-hidden="true">
              {item.icon}
            </span>
          )}
          <BaseSelect.ItemText className={selectNameClass} data-slot="select-item-text">
            {renderOption && !(canCreate && item.value === custom) ? renderOption(item) : item.label}
          </BaseSelect.ItemText>
          <BaseSelect.ItemIndicator className="mp-select-check" data-slot="select-item-indicator">
            <CheckIcon />
          </BaseSelect.ItemIndicator>
        </BaseSelect.Item>
      )),
    [displayedItems, multiple, maximum, activeValues, renderOption, canCreate, custom, classNames?.item],
  );
  return (
    <BaseSelect.Root<string, boolean>
      items={rootItems}
      multiple={multiple}
      value={rootValue}
      onValueChange={(next) => {
        if (next === null) return;
        for (const selected of Array.isArray(next) ? next : [next]) {
          const loaded = remote.items.find((item) => item.value === selected);
          if (loaded) remote.cache.set(selected, loaded);
        }
        if (applyMode && Array.isArray(next)) setDraft(next);
        else commit(next);
      }}
      inputRef={inputRef}
      name={multiple ? undefined : name}
      form={form}
      disabled={disabled}
      modal={false}
      open={open}
      actionsRef={actions}
      onOpenChange={(next, details) => {
        const press = pendingPress.current;
        pendingPress.current = null;
        if (next && press?.canceled && press.event === details.event) {
          details.cancel();
          return;
        }
        requestedOpen.current = next;
        if (next) {
          interacted.current = false;
          prepareSheetWidth();
        }
        closing.current = !next && !reducedMotion;
        if (closing.current) details.preventUnmountOnClose();
        if (next && applyMode) setDraft([...selectedValues]);
        if (!next) setQuery('');
        setOpen(next);
      }}
    >
      <div
        ref={field}
        className={cn(
          'mp-select-field mp:font-control mp:text-foreground mp:min-w-0 mp:relative mp:flex mp:flex-col mp:gap-[8px]',
          classNames?.root,
          className,
        )}
        data-slot="select"
        data-mp-select-size={size}
        data-mp-feedback-reduced={reducedMotion ? '' : undefined}
        style={{ ...cornerStyle(superellipse), '--mp-open': p } as React.CSSProperties}
      >
        <BaseSelect.Label
          className={cn('mp-select-label mp:px-[5px] mp:text-[13px] mp:font-semibold', classNames?.label)}
          data-slot="select-label"
        >
          {label}
        </BaseSelect.Label>
        <BaseSelect.Trigger
          ref={trigger}
          className={cn(selectTriggerVariants({ size }), classNames?.trigger)}
          data-slot="select-trigger"
          data-clearable={clearable && selectedValues.length > 0 ? '' : undefined}
          {...feedbackKeyboard}
          onMouseDownCapture={(event) => {
            if (!disabled && !open && event.button === 0) {
              pendingPress.current = { event: event.nativeEvent, canceled: false };
            }
          }}
          onKeyDownCapture={(event) => {
            feedbackKeyboard.onKeyDownCapture(event);
            const press = pendingPress.current;
            if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
            if (!press && !requestedOpen.current && !open) return;
            if (press) press.canceled = true;
            event.preventDefault();
            event.stopPropagation();
            if (open) actions.current?.close();
            else if (requestedOpen.current) {
              requestedOpen.current = false;
              // A reopen can be canceled before React commits it, while the
              // previous sheet is still returning. Resume that return.
              closing.current = !reducedMotion && p >= 0.001;
              if (!closing.current) actions.current?.unmount();
              setOpen(false);
            }
          }}
        >
          <FieldSurface progress={p} size={controlSize} />
          {!multiple && choice?.icon && (
            <span className="mp-select-glyph" aria-hidden="true">
              {choice.icon}
            </span>
          )}
          <BaseSelect.Value className={selectNameClass} data-slot="select-value" placeholder={placeholder}>
            {enhanced || renderValue
              ? selectedItems.length
                ? selectedItems.map((item, index) => (
                    <React.Fragment key={item.value}>
                      {index > 0 && ', '}
                      {renderValue ? renderValue(item) : item.label}
                    </React.Fragment>
                  ))
                : placeholder
              : undefined}
          </BaseSelect.Value>
          <BaseSelect.Icon className="mp-select-chevron" data-slot="select-icon">
            <ChevronIcon progress={progress} />
          </BaseSelect.Icon>
        </BaseSelect.Trigger>
        {clearable && selectedValues.length > 0 && !disabled && (
          <Button
            size="compact"
            variant="ghost"
            className={cn('mp-select-clear', classNames?.clear)}
            data-slot="select-clear"
            iconLabel={`${clearLabel}: ${label}`}
            onClick={() => {
              if (applyMode && open) setDraft([]);
              else commit(multiple ? [] : '');
            }}
          >
            <Icon name="x" size={16} />
          </Button>
        )}
        {multiple &&
          name &&
          selectedValues.map((selected) => (
            <input
              key={selected}
              type="hidden"
              name={name}
              form={form}
              value={selected}
              disabled={disabled}
            />
          ))}
      </div>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          ref={setPositioner}
          positionMethod="fixed"
          className={cn('mp-select-positioner mp:z-[1000]', classNames?.positioner)}
          data-slot="select-positioner"
          style={sheetWidth ? { width: sheetWidth } : undefined}
          alignItemWithTrigger={false}
          sideOffset={offset}
          align="start"
          collisionPadding={8}
        >
          <BaseSelect.Popup
            ref={popup}
            className={cn(
              'mp-select-popup mp:font-control mp:text-foreground mp:min-w-0 mp:relative mp:p-0 mp:overflow-visible',
              classNames?.popup,
            )}
            data-slot="select-popup"
            data-mp-select-size={size}
            data-mp-theme={portalSettings.theme}
            data-mp-feedback-reduced={reducedMotion ? '' : undefined}
            {...feedbackKeyboard}
            onPointerDownCapture={() => {
              interacted.current = true;
            }}
            onKeyDownCapture={(event) => {
              interacted.current = true;
              feedbackKeyboard.onKeyDownCapture(event);
            }}
            data-phase={open ? 'open' : 'returning'}
            aria-hidden={!open ? true : undefined}
            style={
              {
                ...cornerStyle(superellipse),
                ...portalSettings.style,
                '--mp-reveal': p,
                '--mp-inset': `calc((100% + ${offset}px) * ${1 - p})`,
                '--mp-spread': `calc((100% - ${controlSize}px) * ${1 - ramp(0.08, 0.67, p)})`,
              } as React.CSSProperties
            }
          >
            <ChoiceSurface progress={progress} size={controlSize} sourceRef={trigger} />
            {enhanced ? (
              <div
                className={cn(
                  'mp-select-panel mp:relative mp:isolate mp:flex mp:flex-col mp:overflow-hidden',
                  classNames?.panel,
                )}
                data-slot="select-panel"
              >
                {searchEnabled && (
                  <div
                    className={cn('mp-select-search mp:px-[10px] mp:pt-[10px] mp:pb-0', classNames?.search)}
                    data-slot="select-search"
                  >
                    <Input
                      ref={searchRef}
                      type="search"
                      density="compact"
                      value={query}
                      label={`${inputLabel}: ${label}`}
                      hideLabel
                      placeholder={inputLabel}
                      onChange={(event) => {
                        interacted.current = true;
                        setQuery(event.target.value);
                      }}
                      onKeyDown={(event) => {
                        if (event.nativeEvent.isComposing) {
                          event.stopPropagation();
                          return;
                        }
                        if (event.key === 'Escape' || event.key === 'Tab') return;
                        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                          const available = listRef.current?.querySelectorAll<HTMLElement>(
                            '[role="option"]:not([aria-disabled="true"])',
                          );
                          const item =
                            event.key === 'ArrowDown' ? available?.[0] : available?.[available.length - 1];
                          if (item) {
                            event.preventDefault();
                            item.focus();
                          }
                        }
                        event.stopPropagation();
                      }}
                    />
                  </div>
                )}
                <BaseSelect.List
                  ref={listRef}
                  className={cn(selectListClass, classNames?.list)}
                  data-slot="select-list"
                >
                  <SharedLayout>{options}</SharedLayout>
                </BaseSelect.List>
                {isLoading && (
                  <div
                    className={cn(selectStatusClass, classNames?.status)}
                    data-slot="select-status"
                    role="status"
                  >
                    {messages.loading ?? 'Loading options…'}
                  </div>
                )}
                {!isLoading && !failure && displayedItems.length === 0 && (
                  <div
                    className={cn(selectStatusClass, classNames?.status)}
                    data-slot="select-status"
                    role="status"
                  >
                    {messages.empty ?? 'No options found.'}
                  </div>
                )}
                {failure && (
                  <div
                    className={cn(selectStatusClass, classNames?.status)}
                    data-slot="select-status"
                    role="alert"
                  >
                    <span>{failure}</span>
                    {(onRetry || loadOptions) && (
                      <Button
                        size="compact"
                        variant="ghost"
                        onClick={() => (onRetry ? onRetry() : remote.retry())}
                      >
                        {messages.retry ?? 'Retry'}
                      </Button>
                    )}
                  </div>
                )}
                {loadOptions && remote.ready && remote.nextCursor !== undefined && !failure && (
                  <Button
                    className="mp-select-more"
                    size="compact"
                    variant="ghost"
                    onClick={remote.loadMore}
                    disabled={isLoading}
                  >
                    {messages.loadMore ?? 'Load more'}
                  </Button>
                )}
                {multiple && maximum !== undefined && activeValues.length >= maximum && (
                  <div
                    className={cn(selectStatusClass, classNames?.status)}
                    data-slot="select-status"
                    role="status"
                  >
                    {messages.limit?.(maximum) ?? `Choose up to ${maximum}.`}
                  </div>
                )}
                {applyMode && (
                  <div
                    className={cn(
                      'mp-select-actions mp:flex mp:justify-end mp:gap-[4px] mp:pt-[4px] mp:px-[6px] mp:pb-[8px]',
                      classNames?.actions,
                    )}
                    data-slot="select-actions"
                  >
                    <Button size="compact" variant="ghost" onClick={() => actions.current?.close()}>
                      {messages.cancel ?? 'Cancel'}
                    </Button>
                    <Button
                      size="compact"
                      variant="ghost"
                      onClick={() => {
                        commit(draft);
                        actions.current?.close();
                      }}
                    >
                      {messages.apply ?? 'Apply'}
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <BaseSelect.List className={cn(selectListClass, classNames?.list)} data-slot="select-list">
                <SharedLayout>{options}</SharedLayout>
              </BaseSelect.List>
            )}
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
