import { useState } from 'react';
import { Button, LoadingIndicator } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [paused, setPaused] = useState(false);
  return (
    <div className="mp:grid mp:justify-items-center mp:gap-2.5">
      <LoadingIndicator variant="liquid" label={zh ? '正在处理' : 'Processing'} size={104} paused={paused} />
      <Button variant="secondary" onClick={() => setPaused(!paused)}>
        {paused ? (zh ? '继续' : 'Resume') : zh ? '暂停' : 'Pause'}
      </Button>
    </div>
  );
}
