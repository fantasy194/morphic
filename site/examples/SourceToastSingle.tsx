import { useState } from 'react';
import { Button, SourceToast } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [reminders, setReminders] = useState(0);
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display: 'grid', justifyItems: 'end', gap: 12, width: '100%', maxWidth: 360 }}>
      <SourceToast
        title={
          reminders
            ? zh
              ? '已添加本地提醒'
              : 'Local reminder added'
            : zh
              ? '示例通知'
              : 'Sample notification'
        }
        description={
          reminders
            ? zh
              ? `本次示例添加了 ${reminders} 个提醒`
              : `${reminders} reminder${reminders === 1 ? '' : 's'} in this example`
            : zh
              ? '一条示例消息'
              : 'An example message'
        }
        sourceLabel={zh ? '显示通知' : 'Show notification'}
        dismissLabel={zh ? '关闭通知' : 'Dismiss notification'}
        open={open}
        onOpenChange={setOpen}
        duration={5000}
        notificationKey={reminders}
      />
      <Button
        variant="secondary"
        onClick={() => {
          setReminders((count) => count + 1);
          setOpen(true);
        }}
      >
        {zh ? '添加提醒' : 'Add reminder'}
      </Button>
    </div>
  );
}
