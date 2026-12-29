import { useState } from 'react';
import {
  Calendar,
  MorphicChart,
  MorphicTimeline,
  SectionHeader,
  Surface,
  type CalendarRange,
  type MorphicTimelineEvent,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import './activity.css';

// Each bucket is one local calendar day. Keep it stable across language changes.
function sampleDays() {
  const today = new Date();
  return Array.from({ length: 30 }, (_, i) => {
    const stamp = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + i - 29);
    return new Date(stamp).toISOString().slice(0, 10);
  });
}

export default function Activity({ locale = 'en' }: { locale?: string }) {
  const zh = locale.startsWith('zh');
  const [days] = useState(sampleDays);
  const [range, setRange] = useState<CalendarRange>({ start: days[23], end: days[29] });
  const [selected, setSelected] = useState(range.end);
  const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const samples = [
    ['09:15', 'Opened a review', '发起评审'],
    ['10:40', 'Updated the prototype', '更新原型'],
    ['13:20', 'Resolved a comment', '解决评论'],
    ['15:05', 'Approved the change', '通过变更'],
    ['16:30', 'Published release notes', '发布更新说明'],
  ];
  const counts = [2, 4, 3, 5, 1, 0, 3];
  const points = days
    .map((id, index) => ({
      id,
      label: date.format(new Date(id + 'T00:00:00Z')),
      values: { events: counts[index % counts.length] },
    }))
    .filter(({ id }) => id >= range.start && id <= range.end);
  const point = points.find(({ id }) => id === selected) ?? points[points.length - 1];
  const events: MorphicTimelineEvent[] = samples.slice(0, point.values.events).map(([time, en, cn]) => ({
    id: point.id + 'T' + time,
    dateTime: point.id + 'T' + time,
    time,
    title: zh ? cn : en,
  }));
  return (
    <section className="activity-example mp:mbs-9 mp:mbe-4" aria-label={zh ? '项目动态' : 'Project activity'}>
      <SectionHeader
        title={zh ? '项目动态' : 'Project activity'}
        description={
          zh
            ? '选择日期范围，再选择一天查看示例记录。'
            : 'Choose a date range, then select a day to see its sample events.'
        }
        actions={
          <Calendar
            label={zh ? '动态日期范围' : 'Activity dates'}
            mode="range"
            size="compact"
            locale={locale}
            min={days[0]}
            max={days[29]}
            value={range}
            quickSelect
            confirm
            required
            onValueChange={(next) => {
              if (!next) return;
              setRange(next);
              if (selected < next.start || selected > next.end) setSelected(next.end);
            }}
          />
        }
      />
      <Surface className="activity-summary mp:grid mp:gap-6 mp:mt-4" radius={16}>
        <MorphicChart
          label={zh ? '每日动态' : 'Daily events'}
          variant="bar"
          locale={locale}
          points={points}
          series={[{ id: 'events', label: zh ? '记录数' : 'Events' }]}
          selectedPointId={point.id}
          onPointSelect={({ id }) => setSelected(id)}
          messages={
            zh
              ? {
                  table: '查看数据表',
                  point: '日期',
                  selected: '已选择',
                  selectPoint: '选择日期',
                  selectHint: '点击日期，或用方向键定位后按回车。',
                }
              : { selectHint: 'Click a day, or use the arrow keys and press Enter.' }
          }
        />
        <div className="activity-events mp:border-s mp:border-s-border mp:ps-6 mp:min-w-0">
          <SectionHeader
            className="mp:mb-4"
            title={<time dateTime={point.id}>{point.label}</time>}
            headingLevel={3}
          />
          {events.length ? (
            <MorphicTimeline label={zh ? '当日动态' : 'Events on this day'} events={events} />
          ) : (
            <p>{zh ? '当天没有动态。' : 'No activity on this day.'}</p>
          )}
        </div>
      </Surface>
    </section>
  );
}
