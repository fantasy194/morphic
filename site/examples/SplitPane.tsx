import { useId, useState } from 'react';
import { Button, Input, SplitPane } from '@fantasy194/morphic';

function DetailDraft({ zh }: { zh: boolean }) {
  const [draft, setDraft] = useState('');
  return <Input label={zh ? '草稿备注' : 'Draft note'} value={draft} onValueChange={setDraft} />;
}

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [detailOpen, setDetailOpen] = useState(true);
  const [size, setSize] = useState(50);
  const detailId = useId();
  const panel = { padding: 14, overflowWrap: 'anywhere' as const };
  return (
    <div className="mp:w-full mp:max-w-115 mp:text-foreground mp:grid mp:gap-3">
      <div className="mp:flex mp:items-center mp:justify-between mp:gap-3">
        <Button
          variant="secondary"
          aria-expanded={detailOpen}
          aria-controls={detailId}
          onClick={() => setDetailOpen((open) => !open)}
        >
          {detailOpen ? (zh ? '关闭详情' : 'Close detail') : zh ? '打开详情' : 'Open detail'}
        </Button>
        <span className="mp:text-muted-foreground mp:text-caption">
          {zh ? '主区域' : 'Primary'} {Math.round(size)}%
        </span>
      </div>
      <SplitPane
        label={zh ? '任务列表' : 'Task list'}
        defaultSize={50}
        minSize={25}
        maxSize={75}
        onSizeChange={setSize}
        secondaryOpen={detailOpen}
        secondaryProps={{ id: detailId }}
        style={{ minHeight: 150, border: '1px solid var(--mp-line)' }}
        primary={
          <div style={panel}>
            <strong>{zh ? '任务列表' : 'Task list'}</strong>
            <p className="mp:text-label mp:leading-normal">
              {zh ? '选择一项以查看详情。' : 'Choose an item to see its detail.'}
            </p>
          </div>
        }
        secondary={
          <div style={panel}>
            <strong>{zh ? '详情' : 'Detail'}</strong>
            <p className="mp:text-label mp:leading-normal">
              {zh
                ? '拖动或使用方向键调整宽度，收起后草稿仍在。'
                : 'Drag or use arrow keys to resize. Your draft stays when closed.'}
            </p>
            <DetailDraft zh={zh} />
          </div>
        }
      />
    </div>
  );
}
