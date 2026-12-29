'use client';

import * as React from 'react';
import { usePageActivity } from '../../hooks/activity.js';
import { Button } from './button.js';
import { Icon } from '../../primitives/icon.js';
import { cn } from '../../lib/utils.js';
import { TextTransition } from './text-transition.js';
import { Tooltip } from './tooltip.js';

/** Text can be replaced independently for other languages or product terminology. */
export interface RefreshControlLabels {
  refresh: string;
  retry: string;
  refreshing: string;
  failed: string;
  notUpdated: string;
  lastUpdated: string;
  lastSuccessful: string;
  paused: string;
  nextIn: string;
  retryIn: string;
  refreshHint: string;
  retryHint: string;
}

export interface RefreshControlProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  'children' | 'onError'
> {
  /** Request a refresh or retry. The host owns the operation and its result. */
  onRefresh: () => void;
  /** Keep the action unavailable while a host-owned request is in progress. */
  pending?: boolean;
  disabled?: boolean;
  /** Time of the last confirmed success, as a Date or Unix milliseconds. */
  lastSuccessAt?: Date | number | null;
  /** A host-provided failure message. Retain lastSuccessAt when showing stale data. */
  error?: string | null;
  /** Optional host-supplied deadline, as a Date or Unix milliseconds. Never starts work. */
  nextRefreshAt?: Date | number | null;
  /** Automatic refresh is paused. Manual refresh remains available. */
  paused?: boolean;
  /** Set false for an inactive page. Provider and document visibility also apply. */
  active?: boolean;
  language?: 'en' | 'zh';
  labels?: Partial<RefreshControlLabels>;
}

const messages: Record<'en' | 'zh', RefreshControlLabels> = {
  en: {
    refresh: 'Refresh',
    retry: 'Retry refresh',
    refreshing: 'Refreshing…',
    failed: 'Refresh failed',
    notUpdated: 'Not refreshed yet',
    lastUpdated: 'Last updated',
    lastSuccessful: 'Last successful update',
    paused: 'Auto refresh paused',
    nextIn: 'Next refresh in',
    retryIn: 'Retry in',
    refreshHint: 'Update the current view',
    retryHint: 'Try updating the current view again',
  },
  zh: {
    refresh: '刷新',
    retry: '重试刷新',
    refreshing: '正在刷新…',
    failed: '刷新失败',
    notUpdated: '尚未刷新',
    lastUpdated: '上次更新',
    lastSuccessful: '上次成功更新',
    paused: '自动刷新已暂停',
    nextIn: '下次刷新',
    retryIn: '重试倒计时',
    refreshHint: '更新当前视图',
    retryHint: '再次尝试更新当前视图',
  },
};

function timestamp(value: Date | number | null | undefined): number | null {
  const number = value instanceof Date ? value.getTime() : value;
  return typeof number === 'number' && Number.isFinite(number) && Number.isFinite(new Date(number).getTime())
    ? number
    : null;
}

function duration(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * A display and manual request for host-owned refresh work. Deadlines do not
 * trigger requests, and countdown changes are not repeatedly announced.
 */
export function RefreshControl({
  onRefresh,
  pending = false,
  disabled = false,
  lastSuccessAt,
  error,
  nextRefreshAt,
  paused = false,
  active = true,
  language = 'en',
  labels,
  className,
  ...props
}: RefreshControlProps) {
  const text = { ...messages[language], ...labels };
  const pageActive = usePageActivity();
  const effectiveActive = active && pageActive;
  const last = timestamp(lastSuccessAt);
  const deadline = timestamp(nextRefreshAt);
  const [mounted, setMounted] = React.useState(false);
  const [clock, setClock] = React.useState<{ deadline: number; now: number } | null>(null);

  React.useEffect(() => {
    setMounted(true);
  }, []);
  React.useEffect(() => {
    if (deadline === null || paused || !effectiveActive || pending) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const now = Date.now();
      setClock({ deadline, now });
      if (deadline > now) timer = setTimeout(tick, Math.min(1000, deadline - now));
    };
    tick();
    return () => clearTimeout(timer);
  }, [deadline, paused, effectiveActive, pending]);

  // The first server and client render share an explicit UTC value. Once
  // mounted, show the reader's local date and time without hydration mismatch.
  const lastDate = last === null ? null : new Date(last);
  const formattedLast =
    lastDate &&
    (mounted
      ? new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(lastDate)
      : `${lastDate.toISOString().slice(0, 16).replace('T', ' ')} UTC`);
  const lastTime = lastDate && <time dateTime={lastDate.toISOString()}>{formattedLast}</time>;
  const failed = Boolean(error);
  const status = pending ? text.refreshing : failed ? `${text.failed}: ${error}` : null;
  const statusLabel = status ?? (lastTime ? text.lastUpdated : text.notUpdated);
  const remaining = clock?.deadline === deadline ? duration(deadline - clock.now) : null;
  const schedule =
    !effectiveActive || paused
      ? text.paused
      : !pending && deadline !== null && remaining !== null
        ? `${failed ? text.retryIn : text.nextIn} ${remaining}`
        : null;
  const actionLabel = failed ? text.retry : text.refresh;

  return (
    <div
      data-slot="refresh-control"
      {...props}
      className={cn(
        'mp-refresh mp:inline-flex mp:min-w-0 mp:max-w-full mp:items-center mp:gap-[4px] mp:font-sans mp:text-[0.75rem] mp:leading-[1.4] mp:text-foreground',
        className,
      )}
      data-mp-refresh=""
    >
      <div
        data-slot="refresh-control-copy"
        className="mp-refresh__copy mp:flex mp:min-w-0 mp:flex-col mp:items-end mp:text-right mp:[overflow-wrap:anywhere]"
      >
        <span
          className="mp-refresh__status"
          data-slot="refresh-control-status"
          role="status"
          aria-atomic="true"
          data-error={failed && !pending ? '' : undefined}
        >
          <TextTransition>{statusLabel}</TextTransition>
          {!status && lastTime && <> {lastTime}</>}
        </span>
        {status && lastTime && (
          <span
            data-slot="refresh-control-detail"
            className="mp-refresh__detail mp:font-number mp:text-muted-foreground mp:tabular-nums"
          >
            {text.lastSuccessful} {lastTime}
          </span>
        )}
        {schedule && (
          <span
            data-slot="refresh-control-detail"
            className="mp-refresh__detail mp:font-number mp:text-muted-foreground mp:tabular-nums"
            aria-live="off"
          >
            {schedule}
          </span>
        )}
      </div>
      <Tooltip content={failed ? text.retryHint : text.refreshHint}>
        <Button
          data-slot="refresh-control-action"
          iconLabel={actionLabel}
          size="compact"
          variant="ghost"
          loading={pending}
          disabled={disabled || !effectiveActive}
          onClick={onRefresh}
        >
          <Icon name="refresh-cw" size={18} />
        </Button>
      </Tooltip>
    </div>
  );
}
