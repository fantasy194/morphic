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
        <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--mp-line)' }}>
          <strong>{zh ? '工作清单' : 'Work list'}</strong>
        </div>
      }
      footer={
        <div
          style={{
            padding: '9px 14px',
            borderTop: '1px solid var(--mp-line)',
            color: 'var(--mp-muted)',
            fontSize: 12,
          }}
        >
          {zh ? '6 项任务' : '6 tasks'}
        </div>
      }
    >
      <ol style={{ margin: 0, padding: '4px 14px 4px 36px', color: 'var(--mp-text)', fontSize: 14 }}>
        {items.map(([en, cn]) => (
          <li key={en} style={{ padding: '9px 0' }}>
            {zh ? cn : en}
          </li>
        ))}
      </ol>
    </ScrollArea>
  );
}
