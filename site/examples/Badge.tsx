import { useState } from 'react';
import { Badge, Button } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [ready, setReady] = useState(false);
  const [count, setCount] = useState(98);
  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 18, color: 'var(--mp-text)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Badge tone={ready ? 'success' : 'warning'} dot>
          {ready ? (zh ? '已就绪' : 'Ready') : zh ? '待检查' : 'Needs review'}
        </Badge>
        <Button variant="secondary" onClick={() => setReady((value) => !value)}>
          {zh ? '切换状态' : 'Change status'}
        </Button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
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
