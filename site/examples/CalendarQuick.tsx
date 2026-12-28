import { Calendar } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <Calendar
      type="datetime"
      mode="range"
      precision="second"
      size="compact"
      locale={locale}
      label={zh ? '记录时段' : 'Log window'}
      quickSelect
      quickSelectLayout="menu"
      disableFuture
      clearable
      name={['from', 'to']}
    />
  );
}
