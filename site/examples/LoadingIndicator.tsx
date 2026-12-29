import { useState } from 'react';
import { Button, LoadingIndicator } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [paused, setPaused] = useState(false);
  const label = paused ? (zh ? '同步已暂停' : 'Sync paused') : zh ? '正在同步项目' : 'Syncing projects';
  return (
    <div className="mp:flex mp:items-center mp:gap-4 mp:flex-wrap mp:justify-center">
      <span className="mp:inline-flex mp:gap-2.5 mp:items-center">
        <LoadingIndicator size={18} label={label} paused={paused} />
        <span aria-hidden="true">{label}</span>
      </span>
      <Button size="compact" variant="secondary" onClick={() => setPaused(!paused)}>
        {paused ? (zh ? '继续' : 'Resume') : zh ? '暂停' : 'Pause'}
      </Button>
    </div>
  );
}
