import type { MorphicColumn, MorphicTableManual, MorphicTableView } from './table.js';

export function normalizePageSize(size: number) {
  return Number.isFinite(size) ? Math.max(1, Math.floor(size)) : 8;
}

/** Relying on the first matching ID could dispatch an unrelated operation. */
export function assertTableIds(items: readonly { id: string }[], kind: 'action' | 'filter') {
  const ids = new Set<string>();
  for (const { id } of items) {
    if (!id || !id.trim() || ids.has(id))
      throw new Error('Morphic requires non-empty, unique ' + kind + ' IDs.');
    ids.add(id);
  }
}

export interface RecordRow<Row> {
  id: string;
  row: Row;
  values: Map<string, string | number>;
}

export function indexTable<Row>(
  rows: readonly Row[],
  getRowId: (row: Row) => string,
  columns: readonly MorphicColumn<Row>[],
) {
  const byId = new Map(columns.map((column) => [column.id, column]));
  if (columns.length === 0 || byId.size !== columns.length || byId.has('')) {
    throw new Error('MorphicTable requires non-empty, unique column IDs.');
  }
  const options = new Map<string, Map<string, string>>();
  for (const column of columns) {
    if (column.filterable || column.groupable || column.choices) {
      options.set(column.id, new Map(column.choices?.map((entry) => [entry.value, entry.label])));
    }
  }
  const records = new Map<string, RecordRow<Row>>();
  for (const row of rows) {
    const id = getRowId(row);
    if (!id || records.has(id)) throw new Error('MorphicTable requires a stable, unique ID for each row.');
    const values = new Map<string, string | number>();
    for (const column of columns) {
      const value = column.value(row);
      values.set(column.id, value);
      const labels = options.get(column.id);
      if (labels && !labels.has(String(value))) labels.set(String(value), String(value));
    }
    records.set(id, { id, row, values });
  }
  return { byId, records, options };
}

export function orderedColumns<Row>(byId: Map<string, MorphicColumn<Row>>, order: readonly string[]) {
  const ids = new Set([...order, ...byId.keys()]);
  return Array.from(ids, (key) => byId.get(key)).filter((column) => column !== undefined);
}

export function updateFilter(filters: MorphicTableView['filters'], key: string, values: readonly string[]) {
  const next = { ...filters };
  if (!values.length) delete next[key];
  else return { ...next, [key]: Array.from(new Set(values)) };
  return next;
}

export function selectedAfter(
  current: readonly string[],
  targets: readonly string[],
  checked: boolean,
): string[] {
  const next = new Set(current);
  for (const id of targets) checked ? next.add(id) : next.delete(id);
  return Array.from(next);
}

export function viewTable<Row>(
  data: ReturnType<typeof indexTable<Row>>,
  view: MorphicTableView,
  pageSize: number,
  quickFilter: string | undefined,
  language: 'en' | 'zh',
) {
  const limit = normalizePageSize(pageSize);
  const { records, byId, options } = data;
  const filters = Object.entries(view.filters)
    .filter(([key, values]) => byId.get(key)?.filterable && values.length)
    .map(([key, values]) => [key, new Set(values)] as const);
  const lower = (text: string) => text.toLocaleLowerCase(language);
  const words = lower(view.query.trim()).split(/\s+/).filter(Boolean);
  const matches = (record: RecordRow<Row>) => {
    if (!words.length) return true;
    const searchable = [record.id];
    for (const [id, value] of record.values) {
      const label = options.get(id)?.get(String(value));
      searchable.push(String(value));
      if (label) searchable.push(label);
    }
    const text = lower(searchable.join(' '));
    return words.every((term) => text.includes(term));
  };

  // Count all quick-filter alternatives in the scope of the other filters.
  const quickCounts = new Map<string, number>();
  let quickTotal = 0;
  const quick = filters.find(([id]) => id === quickFilter)?.[1];
  const otherFilters = filters.filter(([id]) => id !== quickFilter);
  const filtered: RecordRow<Row>[] = [];
  for (const record of records.values()) {
    if (!matches(record) || otherFilters.some(([id, set]) => !set.has(String(record.values.get(id)))))
      continue;
    quickTotal++;
    if (quickFilter) {
      const option = String(record.values.get(quickFilter));
      quickCounts.set(option, (quickCounts.get(option) ?? 0) + 1);
      if (quick && !quick.has(option)) continue;
    }
    filtered.push(record);
  }

  const sort = view.sort;
  if (sort && byId.has(sort.column) && byId.get(sort.column)?.sortable !== false) {
    const collator = new Intl.Collator(language, { numeric: true, sensitivity: 'base' });
    const sign = sort.direction === 'asc' ? 1 : -1;
    const compare = byId.get(sort.column)?.compare;
    filtered.sort((a, b) => {
      if (compare) return sign * compare(a.row, b.row);
      const left = a.values.get(sort.column)!;
      const right = b.values.get(sort.column)!;
      return (
        sign *
        (typeof left === 'number' && typeof right === 'number'
          ? left - right
          : collator.compare(String(left), String(right)))
      );
    });
  }

  const groupKey = view.groupBy && byId.get(view.groupBy)?.groupable ? view.groupBy : null;
  const buckets = new Map<string, RecordRow<Row>[]>();
  if (groupKey) {
    for (const record of filtered) {
      const key = String(record.values.get(groupKey));
      const bucket = buckets.get(key);
      if (bucket) bucket.push(record);
      else buckets.set(key, [record]);
    }
  } else if (filtered.length) {
    buckets.set('', filtered);
  }

  // Slice by record count, never by headers. A group spanning a page boundary
  // receives a header on both pages and retains its full count.
  const pageCount = Math.max(1, Math.ceil(filtered.length / limit));
  const page = Math.max(1, Math.min(pageCount, Number.isFinite(view.page) ? Math.floor(view.page) : 1));
  const start = (page - 1) * limit;
  const end = Math.min(start + limit, filtered.length);
  const groups: {
    key: string;
    label: string;
    records: RecordRow<Row>[];
    count: number;
    countScope: 'all' | 'page';
  }[] = [];
  let offset = 0;
  for (const [key, rows] of buckets) {
    if (offset >= end) break;
    if (offset + rows.length > start) {
      groups.push({
        key,
        label: (groupKey && options.get(groupKey)?.get(key)) ?? key,
        count: rows.length,
        countScope: 'all',
        records: rows.slice(Math.max(0, start - offset), end - offset),
      });
    }
    offset += rows.length;
  }
  return { groups, total: filtered.length, quickTotal, quickCounts, groupKey, pageCount, page, start, end };
}

/** The owner has already applied the view and supplied only the requested page. */
export function viewManualTable<Row>(
  data: ReturnType<typeof indexTable<Row>>,
  view: MorphicTableView,
  pageSize: number,
  manual: MorphicTableManual,
) {
  const limit = normalizePageSize(pageSize);
  const total = Number.isFinite(manual.total) ? Math.max(0, Math.floor(manual.total)) : 0;
  const page = Number.isFinite(view.page) ? Math.max(1, Math.floor(view.page)) : 1;
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const start = Math.min((page - 1) * limit, total);
  const end = Math.min(start + data.records.size, total);
  const groupKey = view.groupBy && data.byId.get(view.groupBy)?.groupable ? view.groupBy : null;
  const buckets = new Map<string, RecordRow<Row>[]>();
  for (const record of data.records.values()) {
    const key = groupKey ? String(record.values.get(groupKey)) : '';
    const bucket = buckets.get(key);
    if (bucket) bucket.push(record);
    else buckets.set(key, [record]);
  }
  const groups = Array.from(buckets, ([key, records]) => {
    const provided =
      manual.groupCounts && Object.hasOwn(manual.groupCounts, key) ? manual.groupCounts[key] : undefined;
    const complete = provided !== undefined && Number.isFinite(provided) && provided >= records.length;
    return {
      key,
      label: (groupKey && data.options.get(groupKey)?.get(key)) || key,
      records,
      count: complete ? Math.floor(provided) : records.length,
      countScope: (complete ? 'all' : 'page') as 'all' | 'page',
    };
  });
  const quickCounts = new Map<string, number>();
  for (const [key, count] of Object.entries(manual.quickCounts ?? {})) {
    if (Number.isFinite(count) && count >= 0) quickCounts.set(key, Math.floor(count));
  }
  const quickTotal =
    manual.quickTotal !== undefined && Number.isFinite(manual.quickTotal)
      ? Math.max(0, Math.floor(manual.quickTotal))
      : undefined;
  return { groups, total, quickTotal, quickCounts, groupKey, pageCount, page, start, end };
}
