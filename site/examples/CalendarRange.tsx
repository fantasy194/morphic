import { Calendar } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <Calendar
      presentation="expand"
      mode="range"
      label={zh ? '统计区间' : 'Reporting period'}
      locale={locale}
      name={['from', 'to']}
      maxDays={31}
      quickSelect
      disableFuture
      confirm
      clearable
    />
  );
}
