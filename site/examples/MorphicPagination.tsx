import { useState } from 'react';
import { MorphicPagination } from '@fantasy194/morphic';

const tasks = [
  ['Define the brief', '整理需求'],
  ['Sketch the flow', '绘制流程'],
  ['Review the design', '评审设计'],
  ['Build the form', '实现表单'],
  ['Connect task data', '接入任务数据'],
  ['Check empty states', '检查空状态'],
  ['Test keyboard access', '测试键盘操作'],
  ['Review translations', '检查翻译'],
  ['Prepare the release', '准备发布'],
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [page, setPage] = useState(1);
  const zh = locale.startsWith('zh');
  const pageSize = 3;
  const offset = (page - 1) * pageSize;
  return (
    <div style={{ width: '100%', maxWidth: 360, display: 'grid', gap: 12, color: 'var(--mp-text)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        <strong>{zh ? '迭代任务' : 'Sprint tasks'}</strong>
        <span style={{ fontSize: 13, color: 'var(--mp-muted)' }}>{zh ? '共 9 项' : '9 tasks'}</span>
      </div>
      <ul
        aria-label={zh ? '本页任务' : 'Tasks on this page'}
        style={{
          listStyle: 'none',
          margin: 0,
          padding: 0,
          borderTop: '1px solid var(--mp-line)',
          borderBottom: '1px solid var(--mp-line)',
        }}
      >
        {tasks.slice(offset, offset + pageSize).map((task) => (
          <li key={task[0]} style={{ padding: '9px 0', fontSize: 14, color: 'var(--mp-text)' }}>
            {task[zh ? 1 : 0]}
          </li>
        ))}
      </ul>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
        <output aria-live="polite" style={{ color: 'var(--mp-muted)', fontSize: 12, whiteSpace: 'nowrap' }}>
          {offset + 1}–{Math.min(offset + pageSize, tasks.length)} / {tasks.length}
        </output>
        <MorphicPagination page={page} pageCount={3} onPageChange={setPage} language={zh ? 'zh' : 'en'} />
      </div>
    </div>
  );
}
