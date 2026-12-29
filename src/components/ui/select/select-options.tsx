'use client';

import * as React from 'react';
import type { SelectCursor, SelectItem, SelectOptionsLoader } from './select.js';

interface PageState {
  key: string;
  items: SelectItem[];
  nextCursor?: SelectCursor;
  ready: boolean;
  loading: boolean;
  error: string;
}

const emptyItems: SelectItem[] = [];
export const cursorError = 'The next page did not advance.';

/** Keep stale pages from crossing either a query, an opening, or a scope change. */
export function useSelectOptions(
  open: boolean,
  query: string,
  loadKey: string | number | undefined,
  loader: SelectOptionsLoader | undefined,
  debounce: number,
  retainedValues: readonly string[],
) {
  const key = JSON.stringify([loadKey ?? null, query]);
  const enabled = !!loader;
  const identity = React.useRef({ key, open, enabled });
  identity.current = { key, open, enabled };
  const retained = React.useRef(retainedValues);
  retained.current = retainedValues;
  const [state, setState] = React.useState<PageState>({
    key: '',
    items: [],
    ready: false,
    loading: false,
    error: '',
  });
  const loaderRef = React.useRef(loader);
  loaderRef.current = loader;
  const generation = React.useRef(0);
  const controller = React.useRef<AbortController | null>(null);
  const busy = React.useRef(false);
  const visited = React.useRef(new Set<SelectCursor>());
  const cache = React.useRef(new Map<string, SelectItem>());
  const previousScope = React.useRef(loadKey);
  if (previousScope.current !== loadKey) {
    previousScope.current = loadKey;
    cache.current = new Map();
  }

  const request = React.useCallback(
    (cursor?: SelectCursor) => {
      const load = loaderRef.current;
      if (!load || busy.current || identity.current.key !== key || !identity.current.open) return;
      const current = generation.current;
      const abort = new AbortController();
      const stale = () =>
        abort.signal.aborted ||
        current !== generation.current ||
        identity.current.key !== key ||
        !identity.current.open ||
        !identity.current.enabled;
      controller.current = abort;
      busy.current = true;
      setState((previous) => ({ ...previous, loading: true, error: '' }));
      Promise.resolve()
        .then(() => load({ query, cursor, signal: abort.signal }))
        .then((page) => {
          if (stale()) return;
          if (
            page.nextCursor !== undefined &&
            (page.nextCursor === cursor || visited.current.has(page.nextCursor))
          ) {
            throw new Error(cursorError);
          }
          if (cursor !== undefined) visited.current.add(cursor);
          page.items.forEach((item) => cache.current.set(item.value, item));
          if (cache.current.size > 512) {
            const keep = new Set(retained.current);
            for (const cached of cache.current.keys()) {
              if (cache.current.size <= 512) break;
              if (!keep.has(cached)) cache.current.delete(cached);
            }
          }
          setState((previous) => ({
            key,
            items: Array.from(
              new Map([...previous.items, ...page.items].map((item) => [item.value, item])).values(),
            ),
            nextCursor: page.nextCursor,
            ready: true,
            loading: false,
            error: '',
          }));
        })
        .catch((reason: unknown) => {
          if (stale()) return;
          setState((previous) => ({
            ...previous,
            loading: false,
            error: reason instanceof Error ? reason.message : 'Unable to load options.',
          }));
        })
        .finally(() => {
          if (current === generation.current) busy.current = false;
        });
    },
    [key, query],
  );

  React.useEffect(() => {
    generation.current += 1;
    controller.current?.abort();
    busy.current = false;
    visited.current = new Set();
    setState({ key, items: [], ready: false, loading: open && enabled, error: '' });
    if (!open || !enabled) return;
    const timer = window.setTimeout(() => request(), query ? Math.max(0, debounce) : 0);
    return () => {
      window.clearTimeout(timer);
      generation.current += 1;
      controller.current?.abort();
      busy.current = false;
    };
  }, [open, enabled, key, query, request, debounce]);

  const current = open && enabled && state.key === key;
  const page = current
    ? state
    : { key, items: emptyItems, ready: false, loading: open && enabled, error: '' };
  return {
    ...page,
    cache: cache.current,
    loadMore: () => {
      if (page.ready && page.nextCursor !== undefined && !page.loading && !page.error)
        request(page.nextCursor);
    },
    retry: () => {
      if (!page.loading) request(page.ready ? page.nextCursor : undefined);
    },
  };
}
