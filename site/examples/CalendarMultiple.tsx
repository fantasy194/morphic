import { Calendar } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <Calendar
      presentation="expand"
      mode="multiple"
      label={zh ? '评审日期' : 'Review dates'}
      locale={locale}
      name="days"
      maxSelections={5}
      clearable
      quickSelect
    />
  );
}
