import { useState } from 'react';
import { Checkbox, Input } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string[]>([]);
  const statuses = [
    { id: 'progress', label: zh ? '进行中' : 'In progress' },
    { id: 'done', label: zh ? '已完成' : 'Done' },
  ];
  const tasks = [
    { name: zh ? '整理项目范围' : 'Outline project scope', status: 'done' },
    { name: zh ? '审核设计稿' : 'Review designs', status: 'progress' },
    { name: zh ? '编写交付说明' : 'Write release notes', status: 'progress' },
    { name: zh ? '更新示例数据' : 'Update sample data', status: 'done' },
  ];
  const shown = tasks.filter(
    (task) =>
      (!active.length || active.includes(task.status)) &&
      task.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  return (
    <div className="mp:grid mp:gap-3 mp:w-full">
      <Input
        type="search"
        label={zh ? '搜索任务' : 'Search tasks'}
        name="query"
        placeholder={zh ? '任务名称' : 'Task name'}
        value={query}
        onValueChange={setQuery}
        filters={{
          label: zh ? `筛选任务，已选 ${active.length} 项` : `Task filters, ${active.length} active`,
          title: zh ? '任务状态' : 'Task status',
          closeLabel: zh ? '关闭筛选' : 'Close filters',
          content: (
            <fieldset className="mp:[border:0] mp:m-0 mp:p-0 mp:grid mp:gap-3">
              <legend className="mp:font-emphasis mp:mb-2.5">{zh ? '显示状态' : 'Show status'}</legend>
              {statuses.map((item) => (
                <Checkbox
                  key={item.id}
                  label={item.label}
                  checked={active.includes(item.id)}
                  onCheckedChange={(checked) => {
                    setActive((previous) =>
                      checked ? [...previous, item.id] : previous.filter((id) => id !== item.id),
                    );
                  }}
                />
              ))}
            </fieldset>
          ),
        }}
      />
      <div aria-live="polite" className="mp:text-muted-foreground mp:text-label">
        {zh
          ? `找到 ${shown.length} 个任务`
          : `${shown.length} matching ${shown.length === 1 ? 'task' : 'tasks'}`}
      </div>
      {shown.length ? (
        <ul className="mp:m-0 mp:ps-5 mp:grid mp:gap-1.25 mp:text-body">
          {shown.map((task) => (
            <li key={task.name}>{task.name}</li>
          ))}
        </ul>
      ) : (
        <div className="mp:text-muted-foreground mp:text-label">
          {zh
            ? '没有匹配的任务，试试其他关键词或筛选条件。'
            : 'No tasks match. Try another search or filter.'}
        </div>
      )}
    </div>
  );
}
