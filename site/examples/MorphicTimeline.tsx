import { useState } from 'react';
import { Button, MorphicTimeline, TextTransition, type MorphicTimelineEvent } from '@fantasy194/morphic';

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
            description: zh ? '团队补充了最新的审核说明。' : 'The team added the latest review notes.',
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
      details: zh
        ? '内容与格式检查均已确认，可以继续下一步。'
        : 'Content and formatting checks are confirmed. The next step can begin.',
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
    <div style={{ width: '100%', maxWidth: 440, display: 'grid', gap: 18 }}>
      <div style={{ minHeight: 220, display: 'flex', alignItems: 'flex-end' }}>
        <MorphicTimeline
          label={zh ? '活动时间线' : 'Activity timeline'}
          events={events}
          style={{ width: '100%' }}
        />
      </div>
      <Button variant="secondary" onClick={() => setShowUpdate((value) => !value)}>
        <TextTransition>
          {showUpdate ? (zh ? '撤回动态' : 'Remove update') : zh ? '添加动态' : 'Add update'}
        </TextTransition>
      </Button>
    </div>
  );
}
