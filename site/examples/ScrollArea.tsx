import { ScrollArea } from '@fantasy194/morphic';

const items = [
  ['Gather references', '收集参考'],
  ['Sketch the layout', '绘制布局'],
  ['Review the flow', '检查流程'],
  ['Build the interface', '实现界面'],
  ['Test with a keyboard', '测试键盘操作'],
  ['Prepare the handoff', '准备交接'],
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <ScrollArea
      label={zh ? '工作清单' : 'Work list'}
      style={{ width: '100%', maxWidth: 380, height: 220, border: '1px solid var(--mp-line)' }}
      header={
        <div className="mp:pt-2.5 mp:pr-3.5 mp:pb-2.5 mp:pl-3.5 mp:border-b mp:border-b-border">
          <strong>{zh ? '工作清单' : 'Work list'}</strong>
        </div>
      }
      footer={
        <div className="mp:pt-2.25 mp:pr-3.5 mp:pb-2.25 mp:pl-3.5 mp:border-t mp:border-t-border mp:text-muted-foreground mp:text-caption">
          {zh ? '6 项任务' : '6 tasks'}
        </div>
      }
    >
      <ol className="mp:m-0 mp:pt-1 mp:pr-3.5 mp:pb-1 mp:pl-9 mp:text-foreground mp:text-body">
        {items.map(([en, cn]) => (
          <li key={en} className="mp:pt-2.25 mp:pr-0 mp:pb-2.25 mp:pl-0">
            {zh ? cn : en}
          </li>
        ))}
      </ol>
    </ScrollArea>
  );
}
