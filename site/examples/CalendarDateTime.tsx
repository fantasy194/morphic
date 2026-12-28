import { useState } from 'react';
import { Calendar, type CalendarRange } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [period, setPeriod] = useState<CalendarRange | null>(null);
  return (
    <Calendar
      presentation="expand"
      type="datetime"
      mode="range"
      label={zh ? '活动时段' : 'Activity window'}
      locale={locale}
      name={['start', 'end']}
      value={period}
      onValueChange={setPeriod}
      quickSelect
      disableFuture
      clearable
    />
  );
}
