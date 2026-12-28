import { useRef, useState } from 'react';
import { SourceToast, createToastStore, useToastItems } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [store] = useState(() => createToastStore({ limit: 8 }));
  const items = useToastItems(store);
  const [reminders, setReminders] = useState<Array<{ id: number; title: string }>>([]);
  const next = useRef(0);
  const add = () => {
    const id = ++next.current;
    const suggestions = zh
      ? ['检查设计笔记', '准备会议议程', '给植物浇水', '整理明日计划']
      : ['Review design notes', 'Prepare agenda', 'Water the plants', 'Plan tomorrow'];
    const title = suggestions[(id - 1) % suggestions.length];
    setReminders((current) => [...current, { id, title }]);
    store.push({
      title,
      description: zh ? '已加入提醒清单' : 'Added to reminders',
      action: {
        label: zh ? '撤销' : 'Undo',
        dismissOnAction: true,
        onClick: () => setReminders((current) => current.filter((entry) => entry.id !== id)),
      },
    });
  };
  return (
    <div
      style={{
        display: 'grid',
        alignContent: 'start',
        justifyItems: 'end',
        gap: 12,
        width: '100%',
        maxWidth: 300,
        minHeight: 220,
        boxSizing: 'border-box',
        paddingBlockStart: 48,
        marginInlineEnd: 'clamp(0px, calc(50vw - 200px), 80px)',
      }}
    >
      <SourceToast
        items={items}
        onDismiss={store.dismiss}
        onDismissAll={() => store.dismiss()}
        onSourcePress={add}
        sourceLabel={zh ? '添加提醒' : 'Add reminder'}
        dismissLabel={zh ? '关闭通知' : 'Dismiss notification'}
        dismissAllLabel={zh ? '清除通知' : 'Clear notifications'}
        countLabel={(count: number) =>
          zh ? `${count} 条通知` : `${count} notification${count === 1 ? '' : 's'}`
        }
        pendingLabel={(count: number) =>
          zh ? `还有 ${count} 条通知等待显示` : `${count} more notification${count === 1 ? '' : 's'} waiting`
        }
        label={zh ? '提醒通知' : 'Reminder notifications'}
        maxVisible={3}
      />
      {items.length > 0 && (
        <span style={{ color: 'var(--mp-muted)', fontSize: 12 }}>
          {zh
            ? '点击铃铛添加提醒，可单独关闭或清除全部通知。'
            : 'Select the bell to add reminders. Dismiss one or clear the notifications.'}
        </span>
      )}
      {reminders.length > 0 && (
        <div style={{ width: '100%', color: 'var(--mp-text)', fontSize: 12 }}>
          <strong>{zh ? '提醒清单' : 'Reminders'}</strong>
          <ul
            style={{
              maxHeight: 100,
              overflowY: 'auto',
              margin: '6px 0 0',
              paddingInlineStart: 18,
              color: 'var(--mp-muted)',
            }}
          >
            {reminders.map((reminder) => (
              <li key={reminder.id}>{reminder.title}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
