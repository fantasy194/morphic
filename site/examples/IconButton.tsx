import { useState } from 'react';
import { IconButton } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [saved, setSaved] = useState(false);
  const zh = locale.startsWith('zh');
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <IconButton
        variant="secondary"
        label={zh ? '收藏任务' : 'Bookmark task'}
        aria-pressed={saved}
        onClick={() => setSaved(!saved)}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-4-6 4V4.75Z"
            fill={saved ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      </IconButton>
      <IconButton
        size="compact"
        label={zh ? '清除收藏' : 'Clear bookmark'}
        disabled={!saved}
        onClick={() => setSaved(false)}
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          <path d="M5 5l14 14M19 5 5 19" strokeLinecap="round" />
        </svg>
      </IconButton>
      <span aria-live="polite" style={{ fontSize: 13, color: 'var(--mp-muted)' }}>
        {saved ? (zh ? '已收藏' : 'Bookmarked') : zh ? '未收藏' : 'Not bookmarked'}
      </span>
    </div>
  );
}
