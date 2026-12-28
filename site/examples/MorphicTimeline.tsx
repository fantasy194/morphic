import { useState } from 'react';
import { Button, MorphicTimeline, type MorphicTimelineEvent } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [showUpdate, setShowUpdate] = useState(false);
  const events: MorphicTimelineEvent[] = [
    ...(showUpdate
      ? [
          {
            id: 'update',
            time: '10:45',
            dateTime: '2026-12-12T10:45:00',
            title: zh ? '补充说明已添加' : 'Note added',
            description: zh ? '新的事件插入到列表中。' : 'A new event was inserted.',
          },
        ]
      : []),
    {
      id: 'review',
      time: '10:30',
      dateTime: '2026-12-12T10:30:00',
      title: zh ? '审核完成' : 'Review complete',
      status: zh ? '已完成' : 'Complete',
      tone: 'success',
      details: zh ? '所有检查均已确认。' : 'All checks have been confirmed.',
    },
    {
      id: 'start',
      time: '09:15',
      dateTime: '2026-12-12T09:15:00',
      title: zh ? '开始准备' : 'Preparation started',
      description: zh ? '等待审核结果。' : 'Waiting for the review.',
    },
  ];
  return (
    <div style={{ width: '100%', maxWidth: 480, display: 'grid', gap: 18 }}>
      <MorphicTimeline label={zh ? '活动时间线' : 'Activity timeline'} events={events} />
      <Button variant="secondary" onClick={() => setShowUpdate((value) => !value)}>
        {zh ? '切换新事件' : 'Toggle new event'}
      </Button>
    </div>
  );
}
