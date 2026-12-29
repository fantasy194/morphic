import { useState } from 'react';
import { Button, MorphicProgress } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [progress, setProgress] = useState(40);
  const zh = locale.startsWith('zh');
  const complete = progress === 100;
  return (
    <div className="mp:w-full mp:max-w-90 mp:grid mp:gap-3.5 mp:text-foreground">
      <div className="mp:flex mp:items-baseline mp:justify-between mp:gap-3">
        <strong>{zh ? '准备发布说明' : 'Prepare release notes'}</strong>
        <span className="mp:text-muted-foreground mp:text-caption">
          {complete ? (zh ? '已完成' : 'Complete') : zh ? '进行中' : 'In progress'}
        </span>
      </div>
      <MorphicProgress
        label={zh ? '任务进度' : 'Task progress'}
        value={progress}
        status={complete ? 'complete' : 'normal'}
        statusLabel={complete ? (zh ? '已完成' : 'Complete') : zh ? '进行中' : 'In progress'}
      />
      <div className="mp:flex mp:flex-wrap mp:gap-2">
        <Button
          variant="secondary"
          disabled={complete}
          onClick={() => setProgress((value) => Math.min(100, value + 20))}
        >
          {zh ? '推进 20%' : 'Advance 20%'}
        </Button>
        <Button variant="ghost" onClick={() => setProgress(40)}>
          {zh ? '重置' : 'Reset'}
        </Button>
      </div>
    </div>
  );
}
