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
      className="mp:grid mp:[align-content:start] mp:justify-items-end mp:gap-3 mp:w-full mp:max-w-75 mp:min-h-55 mp:box-border mp:pbs-12"
      style={{ marginInlineEnd: 'clamp(0px, calc(50vw - 200px), 80px)' }}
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
        <span className="mp:text-muted-foreground mp:text-caption">
          {zh
            ? '点击铃铛添加提醒，可单独关闭或清除全部通知。'
            : 'Select the bell to add reminders. Dismiss one or clear the notifications.'}
        </span>
      )}
      {reminders.length > 0 && (
        <div className="mp:w-full mp:text-foreground mp:text-caption">
          <strong>{zh ? '提醒清单' : 'Reminders'}</strong>
          <ul className="mp:max-h-25 mp:overflow-y-auto mp:mt-1.5 mp:mr-0 mp:mb-0 mp:ml-0 mp:ps-4.5 mp:text-muted-foreground">
            {reminders.map((reminder) => (
              <li key={reminder.id}>{reminder.title}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
