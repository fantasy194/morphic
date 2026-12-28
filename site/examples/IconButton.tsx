import { useState } from 'react';
import { Button, Icon, TextTransition } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [saved, setSaved] = useState(false);
  const zh = locale.startsWith('zh');
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Button
        variant="secondary"
        iconLabel={zh ? '收藏任务' : 'Bookmark task'}
        aria-pressed={saved}
        onClick={() => setSaved(!saved)}
      >
        <Icon name="bookmark" size={20} fill={saved ? 'currentColor' : 'none'} />
      </Button>
      <Button
        size="compact"
        iconLabel={zh ? '清除收藏' : 'Clear bookmark'}
        disabled={!saved}
        onClick={() => setSaved(false)}
      >
        <Icon name="x" size={17} />
      </Button>
      <span aria-live="polite" style={{ fontSize: 13, color: 'var(--mp-muted)' }}>
        <TextTransition>
          {saved ? (zh ? '已收藏' : 'Bookmarked') : zh ? '未收藏' : 'Not bookmarked'}
        </TextTransition>
      </span>
    </div>
  );
}
