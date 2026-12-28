import { useState } from 'react';
import { Badge, BadgeAnchor, Button } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [count, setCount] = useState(98);
  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 18 }}>
      <BadgeAnchor
        badge={
          <Badge tone="accent" count={count} aria-label={zh ? `${count} 条消息` : `${count} messages`} />
        }
      >
        <Button variant="secondary" onClick={() => setCount((value) => value + 1)}>
          {zh ? '添加消息' : 'Add message'}
        </Button>
      </BadgeAnchor>
      <span style={{ color: 'var(--mp-muted)', fontSize: 12 }}>
        {zh
          ? '角标显示上限 99，实际计数仍可读取。'
          : 'The visual count caps at 99; its full value remains available.'}
      </span>
    </div>
  );
}
