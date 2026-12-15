import { useState } from 'react';
import { Button, MorphicProgress } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [progress, setProgress] = useState(40);
  const zh = locale.startsWith('zh');
  const complete = progress === 100;
  return (
    <div style={{ width: '100%', maxWidth: 360, display: 'grid', gap: 14, color: 'var(--mp-text)' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <strong>{zh ? '准备发布说明' : 'Prepare release notes'}</strong>
        <span style={{ color: 'var(--mp-muted)', fontSize: 12 }}>
          {complete ? (zh ? '已完成' : 'Complete') : zh ? '进行中' : 'In progress'}
        </span>
      </div>
      <MorphicProgress
        label={zh ? '任务进度' : 'Task progress'}
        value={progress}
        status={complete ? 'complete' : 'normal'}
        statusLabel={complete ? (zh ? '已完成' : 'Complete') : zh ? '进行中' : 'In progress'}
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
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
