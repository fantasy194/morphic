import { Calendar } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
  return (
    <Calendar
      label={zh ? '截止日期' : 'Due date'}
      locale={locale}
      defaultValue={today}
      presentation="expand"
    />
  );
}
