import { useId, useState } from 'react';
import { Button, Input, RadioGroup, RollingNumber, SplitPane } from '@fantasy194/morphic';

const tasks = [
  { en: 'Layout', zh: '布局', detail: 'Check spacing at narrow widths.', note: '检查窄屏下的间距。' },
  { en: 'Colors', zh: '配色', detail: 'Compare light and dark surfaces.', note: '对照深浅两套配色。' },
  { en: 'Motion', zh: '动效', detail: 'Review the reduced motion setting.', note: '检查减少动效时的表现。' },
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [detailOpen, setDetailOpen] = useState(true);
  const [size, setSize] = useState(50);
  const [selected, setSelected] = useState(0);
  const [drafts, setDrafts] = useState(() => tasks.map(() => ''));
  const task = tasks[selected];
  const detailId = useId();
  const panel = { padding: '14px clamp(8px, 2vw, 14px)', overflowWrap: 'anywhere' as const };
  return (
    <div className="mp:w-full mp:max-w-115 mp:text-foreground mp:grid mp:gap-3">
      <div className="mp:flex mp:flex-wrap mp:items-center mp:justify-between mp:gap-3">
        <Button
          variant="secondary"
          aria-expanded={detailOpen}
          aria-controls={detailId}
          onClick={() => setDetailOpen((open) => !open)}
        >
          {detailOpen ? (zh ? '关闭详情' : 'Close detail') : zh ? '打开详情' : 'Open detail'}
        </Button>
        <span className="mp:text-muted-foreground mp:text-caption">
          {zh ? '主区域' : 'Primary'} <RollingNumber value={Math.round(size)} suffix="%" />
        </span>
      </div>
      <SplitPane
        label={zh ? '任务列表' : 'Task list'}
        bordered
        defaultSize={50}
        minSize={25}
        maxSize={75}
        onSizeChange={setSize}
        secondaryOpen={detailOpen}
        secondaryProps={{ id: detailId }}
        style={{ minHeight: 150 }}
        primary={
          <div style={panel}>
            <RadioGroup
              className="mp:grid mp:grid-cols-1"
              label={zh ? '任务列表' : 'Task list'}
              size="compact"
              items={tasks.map((item, index) => ({ value: String(index), label: zh ? item.zh : item.en }))}
              value={String(selected)}
              onValueChange={(next) => {
                setSelected(Number(next));
                setDetailOpen(true);
              }}
            />
          </div>
        }
        secondary={
          <div style={panel}>
            <strong className="mp:text-body">{zh ? task.zh : task.en}</strong>
            <p className="mp:mt-1 mp:mb-3 mp:text-label mp:leading-normal mp:text-muted-foreground">
              {zh ? task.note : task.detail}
            </p>
            <Input
              density="compact"
              label={zh ? '草稿备注' : 'Draft note'}
              value={drafts[selected]}
              onValueChange={(text) =>
                setDrafts((all) => all.map((item, i) => (i === selected ? text : item)))
              }
            />
          </div>
        }
      />
    </div>
  );
}
