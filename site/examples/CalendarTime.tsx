import { Calendar } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <Calendar
      presentation="expand"
      type="time"
      mode="range"
      locale={locale}
      label={zh ? '专注时段' : 'Focus time'}
      name="interval"
      min="08:00"
      max="18:00"
      clearable
      quickSelect={[
        { label: zh ? '晨会' : 'Standup', value: { start: '09:00', end: '09:15' } },
        { label: zh ? '下午' : 'Afternoon', value: { start: '13:00', end: '17:30' } },
      ]}
    />
  );
}
