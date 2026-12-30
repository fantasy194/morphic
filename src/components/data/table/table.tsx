'use client';

import { useMorphicDensity } from '../../../primitives/density.js';
import { cva, type VariantProps } from 'class-variance-authority';
import {
  Fragment,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent,
} from 'react';
import { cornerStyle } from '../../../lib/geometry/corners.js';
import { MaterialOutline } from '../../../primitives/material-outline.js';
import { useMotion, useSpring } from '../../../motion/provider.js';
import { Input } from '../../ui/input/input.js';
import { Button } from '../../ui/button.js';
import { Checkbox } from '../../ui/checkbox.js';
import { LoadingIndicator } from '../../ui/loading.js';
import { RadioGroup } from '../../ui/selection.js';
import { RollingNumber } from '../../ui/rolling-number.js';
import { Select } from '../../ui/select/select.js';
import { feedbackKeyboard } from '../../../motion/feedback.js';
import { DraftSlot, useTableDrafts } from './table-drafts.js';
import { MorphicCell } from './table-cell.js';
import { FilterChips } from '../../ui/filter-chips.js';
import { Menu } from '../../ui/menu.js';
import {
  dataButtonClassName,
  getRowActivationProps,
  MorphicPagination,
  MorphicSortButton,
} from './table-parts.js';
import { ErrorState } from '../../ui/error-state.js';
import { Icon } from '../../../primitives/icon.js';
import { useTableColumns } from './table-columns.js';
import { MorphicCheckbox, SelectionDock, SelectionRail } from './table-selection.js';
import { cn } from '../../../lib/utils.js';
import {
  assertTableIds,
  indexTable,
  normalizePageSize,
  orderedColumns,
  selectedAfter,
  updateFilter,
  viewTable,
  viewManualTable,
} from './table-model.js';

const tableRowVariants = cva('mp-data-row', {
  variants: {
    density: {
      default: 'mp:[&>td]:h-[54px]',
      compact: 'mp:[&>td]:h-[42px]',
    },
  },
  defaultVariants: { density: 'default' },
});

export interface MorphicColumn<Row> {
  id: string;
  label: string;
  /** Unformatted value used for search, sorting, grouping and editing. */
  value: (row: Row) => string | number;
  render?: (row: Row) => ReactNode;
  /** Preferred width in CSS pixels. Narrow containers scroll within the table. */
  width?: number;
  align?: 'start' | 'end';
  sortable?: boolean;
  /** Optional comparator for domain-specific orders, such as priority. */
  compare?: (left: Row, right: Row) => number;
  filterable?: boolean;
  groupable?: boolean;
  /** Preferred order and display names for categorical values. */
  choices?: readonly { value: string; label: string }[];
  editable?: boolean | ((row: Row) => boolean);
  validate?: (next: string, row: Row) => string | undefined;
}

export interface MorphicTableView {
  query: string;
  filters: Readonly<Record<string, readonly string[]>>;
  sort: { column: string; direction: 'asc' | 'desc' } | null;
  /** One-based page in the filtered, sorted and grouped view. */
  page: number;
  groupBy: string | null;
  columnOrder: readonly string[];
}

export interface MorphicGroup {
  column: string;
  value: string;
  label: string;
  /** Matching rows across pages, or on this page when countScope is page. */
  count: number;
  countScope?: 'all' | 'page';
}

/** Server-owned view. Supply rows for the accepted view's current page. */
export interface MorphicTableManual {
  /** Total matching rows after the server applies search and filters. */
  total: number;
  /** Counts across all matching pages, before applying the quick filter. */
  quickCounts?: Readonly<Record<string, number>>;
  quickTotal?: number;
  /** Full counts per value of the active group column, when available. */
  groupCounts?: Readonly<Record<string, number>>;
}

export interface MorphicTableAction<Row> {
  id: string;
  label: string;
  scope?: 'row' | 'selection' | 'both';
  /** Use the danger color and suppress press deformation. */
  destructive?: boolean;
  disabled?: (rows: readonly Row[]) => boolean;
  onSelect: (rows: readonly Row[]) => void;
}

export interface MorphicTableProps<Row> {
  label: string;
  rows: readonly Row[];
  getRowId: (row: Row) => string;
  columns: readonly MorphicColumn<Row>[];
  language?: 'en' | 'zh';
  className?: string;
  /** Show a filterable column as a row of mutually exclusive segments. */
  quickFilter?: string;
  searchPlaceholder?: string;
  /** Controlled size. Omit to let the table own it. */
  pageSize?: number;
  defaultPageSize?: number;
  /** Supply options to show a rows-per-page selector. */
  pageSizes?: readonly number[];
  /** When controlled, accept the size in the owner; a changed size requests page 1. */
  onPageSizeChange?: (size: number) => void;
  /** The host applies query, filters, sort, grouping and paging to rows. */
  manual?: MorphicTableManual;
  density?: NonNullable<VariantProps<typeof tableRowVariants>['density']>;
  view?: MorphicTableView;
  defaultView?: Partial<MorphicTableView>;
  onViewChange?: (view: MorphicTableView) => void;
  selectable?: boolean;
  selectedIds?: readonly string[];
  /** Optional cached rows for selected IDs outside a manual page. */
  selectedRows?: readonly Row[];
  defaultSelectedIds?: readonly string[];
  onSelectionChange?: (ids: string[]) => void;
  actions?: readonly MorphicTableAction<Row>[];
  renderDetails?: (row: Row) => ReactNode;
  renderGroup?: (group: MorphicGroup) => ReactNode;
  /** Activate a row with a click, Enter or Space; nested controls stay independent. */
  onRowActivate?: (row: Row) => void;
  /** Update the owner’s rows to accept an edit. Return false or reject to keep the draft. */
  onCellEdit?: (change: {
    row: Row;
    column: string;
    value: string;
  }) => boolean | void | Promise<boolean | void>;
  empty?: ReactNode;
  loading?: boolean;
  /** Indicates a background refresh while retaining the visible rows. */
  busy?: boolean;
  error?: ReactNode;
  errorTitle?: ReactNode;
  onRetry?: () => void | Promise<unknown>;
  retryLabel?: string;
  retryingLabel?: string;
  /** Optional host-provided summary shown beside the row count. */
  footer?: ReactNode;
}

const emptyView: MorphicTableView = {
  query: '',
  filters: {},
  sort: null,
  page: 1,
  groupBy: null,
  columnOrder: [],
};

function Caret({ expanded }: { expanded: boolean }) {
  const angle = useSpring(expanded ? 90 : 0);
  return (
    <span style={{ display: 'inline-flex', transform: `rotate(${angle}deg)` }}>
      <Icon name="chevron-right" size={16} />
    </span>
  );
}

/** Expand an unclipped inner measurement into a row. Focus never enters a closing detail. */
function Disclosure({
  open,
  id,
  children,
  columns,
}: {
  open: boolean;
  id: string;
  children: () => ReactNode;
  columns: number;
}) {
  const p = useSpring(open ? 1 : 0, { from: 0 });
  if (!open && p === 0) return null;
  return (
    <tr data-slot="table-detail" className="mp-data-detail" aria-hidden={!open || undefined}>
      <td colSpan={columns}>
        <div
          data-slot="table-disclosure"
          className="mp-data-disclosure"
          id={id}
          style={{ gridTemplateRows: Math.max(0, Math.min(p, 1)) + 'fr' }}
        >
          <div style={{ visibility: open ? undefined : 'hidden' }}>
            <div data-slot="table-detail-body" className="mp-data-detail-body">
              {children()}
            </div>
          </div>
        </div>
      </td>
    </tr>
  );
}

function setMembership(values: ReadonlySet<string>, id: string) {
  const next = new Set(values);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

function visibleValues(filters: MorphicTableView['filters'], id: string) {
  return Object.hasOwn(filters, id) ? Array.from(new Set(filters[id])) : [];
}

function Filters<Row>({
  columns,
  options,
  filters,
  update,
  language,
}: {
  columns: readonly MorphicColumn<Row>[];
  options: Map<string, Map<string, string>>;
  filters: MorphicTableView['filters'];
  update: (next: MorphicTableView['filters']) => void;
  language: 'en' | 'zh';
}) {
  return (
    <div
      data-slot="table-filters"
      className="mp-data-facets mp:font-sans mp:text-foreground mp:text-copy mp:text-start mp:leading-[1.45] mp:grid mp:gap-3.5 mp:max-h-[min(380px,45dvh)] mp:overflow-y-auto mp:py-0.5 mp:px-1 mp:[overscroll-behavior:contain]"
    >
      {columns.map(({ id, label }) => {
        const values = visibleValues(filters, id);
        return (
          <fieldset key={id}>
            <legend>{label}</legend>
            {Array.from(options.get(id) ?? [], ([value, text]) => (
              <div
                key={value}
                data-slot="table-filter-option"
                className="mp-data-option mp:flex mp:items-center mp:gap-1 mp:wrap-anywhere mp:rounded-[9px]"
              >
                <Checkbox
                  size="compact"
                  label={text}
                  checked={values.includes(value)}
                  onCheckedChange={(state) =>
                    update(updateFilter(filters, id, selectedAfter(values, [value], state)))
                  }
                />
              </div>
            ))}
          </fieldset>
        );
      })}
      <Button
        size="compact"
        variant="ghost"
        disabled={!columns.some(({ id }) => visibleValues(filters, id).length)}
        onClick={() => update(columns.reduce((next, { id }) => updateFilter(next, id, []), filters))}
      >
        {language === 'zh' ? '清除筛选条件' : 'Clear filters'}
      </Button>
    </div>
  );
}

const columnWidth = (width = 160) => (Number.isFinite(width) ? Math.max(100, width) : 160);
const pageKey = (id: string, value: string) => JSON.stringify([id, value]);
/** A semantic table. Search, sort, filter and grouping are derived from the owner’s data. */
export function MorphicTable<Row>({
  label,
  rows,
  getRowId,
  columns,
  language = 'en',
  className,
  pageSize,
  defaultPageSize = 8,
  pageSizes,
  onPageSizeChange,
  manual,
  density: requestedDensity,
  quickFilter,
  searchPlaceholder,
  view,
  defaultView,
  onViewChange,
  selectable = true,
  selectedIds,
  selectedRows,
  defaultSelectedIds,
  onSelectionChange,
  actions = [],
  renderDetails,
  renderGroup,
  onRowActivate,
  onCellEdit,
  empty,
  error,
  errorTitle = null,
  loading = false,
  busy = false,
  onRetry,
  retryLabel,
  retryingLabel,
  footer,
}: MorphicTableProps<Row>) {
  const density = useMorphicDensity(requestedDensity);
  assertTableIds(actions, 'action');
  const zh = language === 'zh';
  const t = (en: string, cn: string) => (zh ? cn : en);
  const { superellipse, reducedMotion } = useMotion();
  const uid = useId();
  const tableRef = useRef<HTMLTableElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const selectAll = useRef<HTMLInputElement>(null);
  const [initial] = useState(() => ({ ...emptyView, ...defaultView }));
  const [local, setLocal] = useState(initial);
  const current = view ?? local;
  const [localPageSize, setLocalPageSize] = useState(() => normalizePageSize(defaultPageSize));
  const size = normalizePageSize(pageSize ?? localPageSize);
  const [localIds, setLocalIds] = useState<readonly string[]>(defaultSelectedIds ?? []);
  const [expanded, setExpanded] = useState(new Set<string>());
  const [collapsed, setCollapsed] = useState(new Set<string>());
  const data = useMemo(() => indexTable(rows, getRowId, columns), [rows, getRowId, columns]);
  const quick = quickFilter && data.byId.get(quickFilter)?.filterable ? quickFilter : undefined;
  const result = useMemo(
    () =>
      manual ? viewManualTable(data, current, size, manual) : viewTable(data, current, size, quick, language),
    [data, current, size, quick, language, manual],
  );
  const { groupKey, page, pageCount, total, start, end } = result;
  const ordered = useMemo(() => orderedColumns(data.byId, current.columnOrder), [data, current.columnOrder]);
  const selected = new Set((selectedIds ?? localIds).filter((id) => manual || data.records.has(id)));
  const cachedSelection = new Map<string, Row>();
  for (const row of manual ? (selectedRows ?? []) : []) {
    const id = getRowId(row);
    if (!id || cachedSelection.has(id))
      throw new Error('MorphicTable requires a stable, unique ID for each cached selected row.');
    cachedSelection.set(id, row);
  }
  const selection = Array.from(selected).flatMap((id) => {
    const record = data.records.get(id);
    if (record) return [record.row];
    const cached = cachedSelection.get(id);
    return cached === undefined ? [] : [cached];
  });
  const keyFor = (key: string) => pageKey(groupKey ?? '', key);
  const hidden = (key: string) => !!groupKey && collapsed.has(keyFor(key));
  const visible = result.groups.flatMap((group) =>
    hidden(group.key) ? [] : group.records.map(({ id }) => id),
  );
  const onPage = visible.filter((id) => selected.has(id)).length;
  const facets = columns.filter((column) => column.filterable && column.id !== quick);
  const quickValues = quick ? visibleValues(current.filters, quick) : [];
  // A controlled view can supply several alternatives for a shortcut. Show
  // those as individual conditions instead of silently selecting the first.
  const multi = quickValues.length > 1;
  const conditionColumns = multi ? columns.filter((column) => column.filterable) : facets;
  const conditions = conditionColumns.flatMap((column) =>
    visibleValues(current.filters, column.id).map((value) => ({
      id: pageKey(column.id, value),
      label: column.label + ' · ' + (data.options.get(column.id)?.get(value) ?? value),
      column: column.id,
      value,
    })),
  );
  const facetCount = conditions.length - (multi ? quickValues.length : 0);
  const hasFilters = !!(current.query || conditions.length || quickValues.length);
  const batch = actions.filter((action) => action.scope !== 'row');
  const perRow = actions.filter((action) => action.scope !== 'selection');
  const span = columns.length + Number(selectable) + Number(!!renderDetails) + Number(perRow.length > 0);
  const width =
    ordered.reduce((n, column) => n + columnWidth(column.width), 0) +
    (selectable ? 42 : 0) +
    (renderDetails ? 36 : 0) +
    (perRow.length ? 44 : 0);
  const blocked = loading || !!error;
  // A manual page is not evidence that an off-page row was removed.
  const draftSlot = useTableDrafts(data.records, data.byId, blocked || !!manual);

  function change(patch: Partial<MorphicTableView>) {
    const next = { ...current, page, ...patch };
    if (view === undefined) setLocal(next);
    onViewChange?.(next);
  }

  function changePageSize(next: number) {
    if (next === size) return;
    if (pageSize === undefined) setLocalPageSize(next);
    onPageSizeChange?.(next);
  }

  // A controlled size can be refused. Reset the page only after it changes.
  const lastSize = useRef(size);
  useEffect(() => {
    if (lastSize.current === size) return;
    lastSize.current = size;
    if (current.page !== 1) change({ page: 1 });
  }, [size]);

  function changeSelection(ids: readonly string[], checked: boolean) {
    const next = selectedAfter(Array.from(selected), ids, checked);
    if (selectedIds === undefined) setLocalIds(next);
    onSelectionChange?.(next);
  }

  const { groupZone, header, overlay } = useTableColumns({
    columns: ordered,
    groupBy: groupKey,
    language,
    tableRef,
    onReorder: (columnOrder) => change({ columnOrder }),
    onGroupChange: (groupBy) => change({ groupBy, page: 1 }),
  });

  function sortBy(column: string) {
    const direction = current.sort?.column === column ? current.sort.direction : null;
    change({
      sort: direction === 'desc' ? null : { column, direction: direction === 'asc' ? 'desc' : 'asc' },
      page: 1,
    });
  }
  function updateFilters(filters: MorphicTableView['filters']) {
    change({ filters, page: 1 });
  }
  const clearRequest = useRef<Element | null>(null);
  useEffect(() => {
    const origin = clearRequest.current;
    if (!origin || hasFilters) return;
    clearRequest.current = null;
    const doc = origin.ownerDocument;
    if (doc.activeElement === origin || doc.activeElement === doc.body)
      search.current?.focus({ preventScroll: true });
  }, [hasFilters]);
  function clearAll(origin: HTMLButtonElement) {
    // On WebKit a click can focus the scroll region that owns the button.
    // Remember that origin too, but leave a subsequent focus change alone.
    const active = origin.ownerDocument.activeElement;
    clearRequest.current = active?.contains(origin) ? active : origin;
    change({ query: '', filters: {}, page: 1 });
  }
  const quickOptions = new Map(quick ? data.options.get(quick) : undefined);
  for (const value of quickValues) if (!quickOptions.has(value)) quickOptions.set(value, value);
  const quickItems = quick
    ? [
        { value: 'all', label: t('All', '全部'), count: result.quickTotal },
        ...(multi
          ? [{ value: 'custom', label: quickValues.length + t(' values', ' 项'), count: total }]
          : []),
        ...Array.from(quickOptions, ([id, label]) => ({
          value: 'v' + id,
          label,
          count: manual && !manual.quickCounts ? undefined : (result.quickCounts.get(id) ?? 0),
        })),
      ]
    : [];
  const quickProps = quick
    ? {
        label: data.byId.get(quick)!.label,
        value: multi ? 'custom' : quickValues.length ? 'v' + quickValues[0] : 'all',
        onValueChange: (value: string) => {
          if (value !== 'custom')
            updateFilters(updateFilter(current.filters, quick, value === 'all' ? [] : [value.slice(1)]));
        },
      }
    : null;
  const searchProps = {
    ref: search,
    value: current.query,
    placeholder: searchPlaceholder ?? t('Search rows', '搜索记录'),
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Escape' && !event.nativeEvent.isComposing && current.query) {
        event.preventDefault();
        event.stopPropagation();
        change({ query: '', page: 1 });
      }
    },
  };

  const labelFor = (column: MorphicColumn<Row>, value: string | number) =>
    data.options.get(column.id)?.get(String(value)) ?? value;
  const activeSort =
    current.sort && data.byId.get(current.sort.column)?.sortable !== false ? current.sort : null;
  const filterTitle = t('Filters', '筛选');
  const searchLabel = t('Search ', '搜索') + label;
  const rowLabel = (id: string) => t('Details for ', '详情 ') + id;

  return (
    <div
      data-slot="table-container"
      className={cn(
        'mp-data mp:font-sans mp:text-foreground mp:text-copy mp:text-start mp:leading-[1.45] mp:w-full mp:min-w-0 mp:bg-card mp:border mp:border-solid mp:border-border mp:py-0 mp:px-4',
        className,
      )}
      data-density={density}
      data-mp-reduced={reducedMotion || undefined}
      style={cornerStyle(superellipse)}
      role="region"
      aria-label={label}
      {...feedbackKeyboard}
      onKeyDown={(event) => {
        if (
          event.key !== '/' ||
          event.altKey ||
          event.metaKey ||
          event.ctrlKey ||
          event.nativeEvent.isComposing ||
          (event.target instanceof HTMLElement &&
            event.target.closest('input,textarea,select,[contenteditable=true]'))
        )
          return;
        if (!event.currentTarget.contains(event.target as Node)) return;
        event.preventDefault();
        search.current?.focus();
      }}
    >
      <MaterialOutline border radius={22} exponent={superellipse} />
      <div
        data-slot="table-toolbar"
        className="mp-data-toolbar mp:flex mp:gap-3 mp:items-center mp:flex-wrap mp:py-4"
      >
        {quickProps && (
          <>
            <RadioGroup
              segmented
              className="mp-data-quick"
              {...quickProps}
              items={quickItems.map(({ value, label, count }) => ({
                value,
                label: (
                  <>
                    {label} {count !== undefined && <RollingNumber value={count} />}
                  </>
                ),
              }))}
            />
            <Select
              className="mp-data-quick-menu"
              {...quickProps}
              items={quickItems.map(({ value, label, count }) => ({
                value,
                label: count === undefined ? label : label + ' (' + count + ')',
              }))}
            />
          </>
        )}
        <div
          data-slot="table-search"
          className="mp-data-search mp:min-w-0 mp:flex-[1_1_255px] mp:max-w-[340px] mp:ms-auto"
        >
          <Input
            {...searchProps}
            type="search"
            label={searchLabel}
            hideLabel
            clearable
            clearLabel={t('Clear search', '清空搜索')}
            onValueChange={(query) => change({ query, page: 1 })}
            filters={
              facets.length
                ? {
                    label: facetCount ? filterTitle + ' (' + facetCount + ')' : filterTitle,
                    title: filterTitle,
                    closeLabel: t('Close filters', '关闭筛选'),
                    content: (
                      <Filters
                        language={language}
                        columns={facets}
                        filters={current.filters}
                        options={data.options}
                        update={updateFilters}
                      />
                    ),
                  }
                : undefined
            }
          />
        </div>
      </div>
      <FilterChips
        variant="applied"
        label={t('Applied filters', '已选筛选条件')}
        items={conditions.map(({ id, label }) => ({ value: id, label }))}
        value={conditions.map(({ id }) => id)}
        emptyFocusRef={search}
        removeLabel={(item) => t('Remove ', '移除') + item.label}
        onValueChange={(values) => {
          const remaining = new Set(values);
          const item = conditions.find((entry) => !remaining.has(entry.id));
          if (!item) return;
          updateFilters(
            updateFilter(
              current.filters,
              item.column,
              visibleValues(current.filters, item.column).filter((value) => value !== item.value),
            ),
          );
        }}
      />
      {groupZone}
      {busy && !blocked && (
        <div
          data-slot="table-busy"
          className="mp-data-busy mp:pt-0 mp:px-1 mp:pb-2 mp:text-label mp:text-muted-foreground"
          role="status"
        >
          {t('Updating rows…', '正在更新记录…')}
        </div>
      )}
      <div
        data-slot="table-scroll"
        className="mp-data-scroll mp:relative mp:min-w-0 mp:max-w-full mp:overflow-x-auto mp:[overscroll-behavior-inline:contain]"
        tabIndex={0}
        role="region"
        aria-label={t('Table columns', '表格列')}
      >
        <table
          ref={tableRef}
          data-slot="table"
          className="mp-data-table mp:w-full mp:table-fixed mp:[border-collapse:separate] mp:[border-spacing:0] mp:text-inherit"
          aria-label={label}
          aria-busy={loading || busy || undefined}
          style={{ minWidth: width }}
        >
          <colgroup>
            {selectable && <col style={{ width: 42 }} />}
            {ordered.map((column) => (
              <col key={column.id} style={{ width: columnWidth(column.width) }} />
            ))}
            {!!perRow.length && <col style={{ width: 44 }} />}
            {renderDetails && <col style={{ width: 36 }} />}
          </colgroup>
          <thead data-slot="table-header">
            <tr data-slot="table-row">
              {selectable && (
                <th data-slot="table-head" scope="col" className="mp-data-selection">
                  <MorphicCheckbox
                    ref={selectAll}
                    label={t('Select visible rows', '全选可见行')}
                    disabled={blocked || !visible.length}
                    checked={!onPage ? false : onPage === visible.length ? true : 'mixed'}
                    onCheckedChange={(checked) => changeSelection(visible, checked)}
                  />
                </th>
              )}
              {ordered.map((column) => {
                const direction = activeSort?.column === column.id ? activeSort.direction : undefined;
                return header(
                  column.id,
                  column.sortable === false ? (
                    <span className="mp-data-header-label mp:ps-1 mp:min-w-0">{column.label}</span>
                  ) : (
                    <MorphicSortButton direction={direction} onClick={() => sortBy(column.id)}>
                      {column.label}
                    </MorphicSortButton>
                  ),
                  {
                    scope: 'col',
                    'aria-sort':
                      direction === 'asc' ? 'ascending' : direction === 'desc' ? 'descending' : undefined,
                  },
                );
              })}
              {!!perRow.length && (
                <th data-slot="table-head" scope="col">
                  <span className="mp-data-sr mp:absolute mp:overflow-hidden mp:whitespace-nowrap mp:[clip-path:inset(50%)] mp:[inline-size:1px] mp:[block-size:1px]">
                    {t('Actions', '操作')}
                  </span>
                </th>
              )}
              {renderDetails && (
                <th data-slot="table-head" scope="col">
                  <span className="mp-data-sr mp:absolute mp:overflow-hidden mp:whitespace-nowrap mp:[clip-path:inset(50%)] mp:[inline-size:1px] mp:[block-size:1px]">
                    {t('Details', '详情')}
                  </span>
                </th>
              )}
            </tr>
          </thead>
          {blocked || !result.groups.length ? (
            <tbody data-slot="table-body">
              <tr data-slot="table-row">
                <td
                  data-slot="table-empty"
                  colSpan={span}
                  className="mp-data-empty mp:h-[160px] mp:text-start mp:text-muted-foreground mp:p-0"
                >
                  <div className="mp-data-empty-content mp:py-5 mp:px-2.5 mp:text-center">
                    {error ? (
                      <ErrorState
                        size="compact"
                        language={language}
                        title={errorTitle}
                        message={error}
                        retrying={busy}
                        onRetry={onRetry}
                        retryLabel={retryLabel}
                        retryingLabel={retryingLabel}
                      />
                    ) : loading ? (
                      <div
                        className="mp-data-loading mp:inline-flex mp:items-center mp:gap-2"
                        data-slot="table-loading"
                        role="status"
                      >
                        <LoadingIndicator label={null} />
                        {t('Loading rows…', '正在加载…')}
                      </div>
                    ) : hasFilters ? (
                      <>
                        <p role="status">{t('No rows match these filters.', '没有符合条件的记录。')}</p>
                        <Button
                          size="compact"
                          variant="ghost"
                          onClick={(event) => clearAll(event.currentTarget)}
                        >
                          {t('Clear search and filters', '清空搜索和筛选')}
                        </Button>
                      </>
                    ) : (
                      (empty ?? t('No rows to display.', '暂无记录。'))
                    )}
                  </div>
                </td>
              </tr>
            </tbody>
          ) : (
            result.groups.map((group) => {
              const groupId = keyFor(group.key);
              const open = !hidden(group.key);
              return (
                <tbody data-slot="table-body" key={groupId}>
                  {groupKey && (
                    <tr data-slot="table-group" className="mp-data-group">
                      <th data-slot="table-head" scope="rowgroup" colSpan={span}>
                        <button
                          type="button"
                          className={dataButtonClassName}
                          aria-expanded={open}
                          onClick={() => setCollapsed((prev) => setMembership(prev, groupId))}
                        >
                          <Caret expanded={open} />
                          {renderGroup?.({
                            column: groupKey,
                            value: group.key,
                            label: group.label,
                            count: group.count,
                            countScope: group.countScope,
                          }) ?? group.label}
                          <RollingNumber value={group.count} />
                          {group.countScope === 'page' && <span>{t(' on this page', '（本页）')}</span>}
                        </button>
                      </th>
                    </tr>
                  )}
                  {open &&
                    group.records.map(({ row, id, values }, index) => {
                      const previous = group.records[index - 1];
                      const next = group.records[index + 1];
                      const checked = selectable && selected.has(id);
                      const isExpanded = !!renderDetails && expanded.has(id);
                      const joinPrev =
                        checked &&
                        !!previous &&
                        selected.has(previous.id) &&
                        !(renderDetails && expanded.has(previous.id));
                      const joinNext = checked && !!next && selected.has(next.id) && !isExpanded;
                      const detailId = uid + '-detail-' + encodeURIComponent(id);
                      return (
                        <Fragment key={id}>
                          <tr
                            data-slot="table-row"
                            className={tableRowVariants({ density })}
                            data-row-id={id}
                            {...(onRowActivate
                              ? getRowActivationProps(() => onRowActivate(row), { language })
                              : { tabIndex: perRow.length ? 0 : undefined })}
                            data-selected={checked || undefined}
                            data-join-prev={joinPrev || undefined}
                            data-join-next={joinNext || undefined}
                          >
                            {selectable && (
                              <td data-slot="table-cell" className="mp-data-selection">
                                <SelectionRail selected={checked} joinPrev={!!joinPrev} joinNext={joinNext} />
                                <MorphicCheckbox
                                  label={t('Select ', '选择 ') + id}
                                  checked={checked}
                                  onCheckedChange={(value) => changeSelection([id], value)}
                                />
                              </td>
                            )}
                            {ordered.map((column) => {
                              const value = values.get(column.id)!;
                              const content = column.render ? column.render(row) : labelFor(column, value);
                              const edit =
                                typeof column.editable === 'function'
                                  ? column.editable(row)
                                  : column.editable;
                              return (
                                <td
                                  data-slot="table-cell"
                                  key={column.id}
                                  data-column={column.id}
                                  style={{ textAlign: column.align }}
                                >
                                  {onRowActivate && !perRow.length && column.id === ordered[0]?.id && (
                                    <span className="mp-data-row-focus" aria-hidden="true">
                                      <span />
                                    </span>
                                  )}
                                  {edit && onCellEdit ? (
                                    <DraftSlot.Provider value={draftSlot(id, column.id)}>
                                      <MorphicCell
                                        label={column.label + ' · ' + id}
                                        language={language}
                                        value={String(value)}
                                        validate={(next) => column.validate?.(next, row)}
                                        onCommit={(next) =>
                                          onCellEdit({ row, column: column.id, value: next })
                                        }
                                      >
                                        {content}
                                      </MorphicCell>
                                    </DraftSlot.Provider>
                                  ) : (
                                    content
                                  )}
                                </td>
                              );
                            })}
                            {!!perRow.length && (
                              <td data-slot="table-cell" className="mp-data-utility">
                                <Menu
                                  contextual
                                  label={t('Actions for ', '操作 ') + id}
                                  items={perRow.map((action) => ({
                                    value: action.id,
                                    label: action.label,
                                    destructive: action.destructive,
                                    disabled: action.disabled?.([row]),
                                  }))}
                                  onSelect={(actionId) => {
                                    const action = perRow.find((item) => item.id === actionId);
                                    if (action && !action.disabled?.([row])) action.onSelect([row]);
                                  }}
                                />
                              </td>
                            )}
                            {renderDetails && (
                              <td data-slot="table-cell" className="mp-data-utility">
                                <button
                                  type="button"
                                  className={cn(dataButtonClassName, 'mp-data-expand')}
                                  onClick={() => setExpanded((prev) => setMembership(prev, id))}
                                  aria-expanded={isExpanded}
                                  aria-label={rowLabel(id)}
                                  aria-controls={isExpanded ? detailId : undefined}
                                >
                                  <Caret expanded={isExpanded} />
                                </button>
                              </td>
                            )}
                          </tr>
                          {renderDetails && (
                            <Disclosure id={detailId} columns={span} open={isExpanded}>
                              {() => renderDetails(row)}
                            </Disclosure>
                          )}
                        </Fragment>
                      );
                    })}
                </tbody>
              );
            })
          )}
        </table>
      </div>
      {!blocked && (
        <footer
          data-slot="table-footer"
          className="mp-data-footer mp:grid mp:gap-2.5 mp:items-center mp:min-h-[72px] mp:py-3 mp:px-0"
        >
          <div
            data-slot="table-count"
            className="mp-data-count mp:text-label mp:text-muted-foreground mp:font-number mp:tabular-nums mp:grid mp:gap-0.5"
          >
            <div role="status" aria-atomic="true">
              <span>
                {result.groups.length && end > start ? start + 1 + '–' + end : '0'}
                {zh ? ' / ' : ' of '}
                <RollingNumber value={total} />
                {zh ? ' 条' : ''}
              </span>
              {selectable && selected.size > onPage && (
                <span>
                  {zh
                    ? '另有 ' + (selected.size - onPage) + ' 条未显示'
                    : selected.size - onPage + ' selected outside view'}
                </span>
              )}
              {!!batch.length && selection.length !== selected.size && (
                <span>
                  {t(
                    'Selected rows must be available for batch actions.',
                    '需取得所有选中行后才能批量操作。',
                  )}
                </span>
              )}
            </div>
            {footer != null && (
              <div data-slot="table-summary" className="mp-data-summary mp:wrap-anywhere">
                {footer}
              </div>
            )}
          </div>
          {selectable && (
            <SelectionDock
              count={selected.size}
              language={language}
              actions={batch.map((action) => ({
                id: action.id,
                label: action.label,
                destructive: action.destructive,
                disabled: selection.length !== selected.size || action.disabled?.(selection),
              }))}
              onAction={(id) => {
                const action = batch.find((action) => action.id === id);
                if (action && selection.length === selected.size && !action.disabled?.(selection))
                  action.onSelect(selection);
              }}
              onClear={() => changeSelection(Array.from(selected), false)}
              onExitFocus={() =>
                (selectAll.current?.disabled ? search.current : selectAll.current)?.focus({
                  preventScroll: true,
                })
              }
            />
          )}
          <MorphicPagination
            page={page}
            pageCount={pageCount}
            language={language}
            onPageChange={(next) => change({ page: next })}
            disabled={busy}
            pageSize={pageSizes && (pageSize === undefined || onPageSizeChange) ? size : undefined}
            pageSizes={pageSizes}
            onPageSizeChange={
              pageSizes && (pageSize === undefined || onPageSizeChange) ? changePageSize : undefined
            }
          />
        </footer>
      )}
      {overlay}
    </div>
  );
}
