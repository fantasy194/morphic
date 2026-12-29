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
    <div className="mp:w-full mp:max-w-90 mp:grid mp:gap-3 mp:text-foreground">
      <div className="mp:flex mp:justify-between mp:gap-3">
        <strong>{zh ? '迭代任务' : 'Sprint tasks'}</strong>
        <span className="mp:text-label mp:text-muted-foreground">{zh ? '共 9 项' : '9 tasks'}</span>
      </div>
      <ul
        aria-label={zh ? '本页任务' : 'Tasks on this page'}
        className="mp:list-none mp:m-0 mp:p-0 mp:border-t mp:border-t-border mp:border-b mp:border-b-border"
      >
        {tasks.slice(offset, offset + pageSize).map((task) => (
          <li key={task[0]} className="mp:pt-2.25 mp:pr-0 mp:pb-2.25 mp:pl-0 mp:text-body mp:text-foreground">
            {task[zh ? 1 : 0]}
          </li>
        ))}
      </ul>
      <div className="mp:flex mp:items-center mp:justify-between mp:gap-1">
        <output aria-live="polite" className="mp:text-muted-foreground mp:text-caption mp:whitespace-nowrap">
          {offset + 1}–{Math.min(offset + pageSize, tasks.length)} / {tasks.length}
        </output>
        <MorphicPagination page={page} pageCount={3} onPageChange={setPage} language={zh ? 'zh' : 'en'} />
      </div>
    </div>
  );
}
