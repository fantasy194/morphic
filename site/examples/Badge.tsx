import { useState } from 'react';
import { Badge, Button, Icon } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState(98);
  return (
    <div className="mp:grid mp:justify-items-start mp:gap-4.5 mp:text-foreground">
      <div className="mp:flex mp:items-center mp:gap-2.5 mp:flex-wrap">
        <Badge
          tone={ready ? 'success' : 'warning'}
          icon={<Icon name={ready ? 'circle-check' : 'circle-alert'} size={14} />}
        >
          {ready ? (zh ? '已就绪' : 'Ready') : zh ? '等待检查' : 'Needs review'}
        </Badge>
        <Button variant="secondary" onClick={() => setReady((value) => !value)}>
          {zh ? '切换状态' : 'Change status'}
        </Button>
      </div>
      <div className="mp:flex mp:items-center mp:gap-2.5 mp:flex-wrap">
        <Badge tone="accent" count={count}>
          {zh ? '消息' : 'Messages'}
        </Badge>
        <Button variant="secondary" onClick={() => setCount((value) => value + 1)}>
          {zh ? '添加消息' : 'Add message'}
        </Button>
      </div>
    </div>
  );
}
