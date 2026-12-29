import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Button, Skeleton } from '@fantasy194/morphic';
import { useLocale, useText } from './commons';

const examples = import.meta.glob<ComponentType<{ locale?: string }>>('./examples/*.tsx', {
  import: 'default',
});

// Each glob entry has a stable loader. Keep preview and source requests
// independent so a slow or failed source file cannot reset an edited form.
export function ExampleFile<T>({
  load,
  children,
}: {
  load: () => Promise<T>;
  children: (value: T) => ReactNode;
}) {
  const t = useText();
  const [file, setFile] = useState<{ load: typeof load; value: T | null }>();
  useEffect(() => {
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

  if (file?.load !== load) return <Skeleton shape="rect" style={{ width: '100%', height: 174 }} />;
  if (file.value === null)
    return (
      <div role="alert">
        <p>{t('The example file could not be loaded.', '未能加载示例文件。')}</p>
        <Button variant="outline" onClick={() => location.reload()}>
          {t('Reload page', '重新加载页面')}
        </Button>
      </div>
    );
  return children(file.value);
}

export function Demo({ name, file = name }: { name: string; file?: string }) {
  const locale = useLocale();
  return (
    <ExampleFile load={examples['./examples/' + file + '.tsx']}>
      {(Example) => (
        <div className="demo" data-example={name}>
          <Example key={locale} locale={locale} />
        </div>
      )}
    </ExampleFile>
  );
}
