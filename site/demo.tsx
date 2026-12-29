import type { ComponentType } from 'react';
import { useLocale } from './commons';
import { LazyContent } from './lazy-content';

const examples = import.meta.glob<ComponentType<{ locale?: string }>>('./examples/*.tsx', {
  import: 'default',
});

export function Demo({ name, file = name }: { name: string; file?: string }) {
  const locale = useLocale();
  return (
    <LazyContent load={examples['./examples/' + file + '.tsx']}>
      {(Example) => (
        <div className="demo" data-example={name}>
          <Example key={locale} locale={locale} />
        </div>
      )}
    </LazyContent>
  );
}
