import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Button, LoadingIndicator, Skeleton } from '@fantasy194/morphic';
import { useText } from './commons';

// Use stable module-level imports. A late response belongs to its original request,
// even when a route or selected example changes before the file arrives.
export function LazyContent<T>({
  load,
  children,
  fallback,
}: {
  load: (() => Promise<T>) | undefined;
  children: (value: T) => ReactNode;
  fallback?: ReactNode;
}) {
  const t = useText();
  const [file, setFile] = useState<{ load: typeof load; value: T | null }>();
  useEffect(() => {
    if (!load) return;
    let active = true;
    load().then(
      (value) => {
        if (active) setFile({ load, value });
      },
      () => {
        if (active) setFile({ load, value: null });
      },
    );
    return () => {
      active = false;
    };
  }, [load]);

  if (load && file?.load !== load)
    return fallback ?? <Skeleton shape="rect" style={{ width: '100%', height: 174 }} />;
  if (!load || !file || file.value === null)
    return (
      <div role="alert">
        <p>{t('This section could not be loaded.', '未能加载这部分内容。')}</p>
        <Button variant="outline" onClick={() => location.reload()}>
          {t('Reload page', '重新加载页面')}
        </Button>
      </div>
    );
  return children(file.value);
}

// Declare once per route so navigating between examples preserves the shell and sidebar.
export function lazyPage<Props extends object>(load: () => Promise<{ default: ComponentType<Props> }>) {
  return function Page(props: Props) {
    const t = useText();
    return (
      <LazyContent
        load={load}
        fallback={
          <div className="route-progress site:text-muted-foreground site:py-12.5 site:min-h-[55vh]">
            <LoadingIndicator label={t('Loading…', '加载中…')} />
          </div>
        }
      >
        {({ default: View }) => <View {...props} />}
      </LazyContent>
    );
  };
}
