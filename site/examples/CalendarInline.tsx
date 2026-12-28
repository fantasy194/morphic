import { Calendar } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <Calendar
      presentation="inline"
      locale={locale}
      label={zh ? '工作日' : 'Working day'}
      isDateDisabled={(day) => [0, 6].includes(new Date(day + 'T00:00:00Z').getUTCDay())}
      quickSelect
      clearable
    />
  );
}
