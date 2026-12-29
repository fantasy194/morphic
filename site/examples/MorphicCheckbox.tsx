import { useState } from 'react';
import { Checkbox } from '@fantasy194/morphic';

const tasks = [
  { id: 'brief', en: 'Outline the brief', zh: '整理需求' },
  { id: 'design', en: 'Review the design', zh: '评审设计' },
  { id: 'launch', en: 'Prepare the release', zh: '准备发布' },
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [selected, setSelected] = useState<string[]>(['brief']);
  const zh = locale.startsWith('zh');
  const all = selected.length === tasks.length ? true : selected.length ? 'mixed' : false;
  const allLabel = zh ? '选择全部任务' : 'Select all tasks';

  return (
    <fieldset className="mp:grid mp:gap-2.5 mp:w-full mp:max-w-80 mp:m-0 mp:p-0 mp:[border:0]">
      <legend className="mp:mb-2.5 mp:font-emphasis">{zh ? '选择任务' : 'Choose tasks'}</legend>
      <div className="mp:flex mp:items-center mp:gap-2 mp:border-b mp:border-b-border mp:pb-2">
        <Checkbox
          size="compact"
          label={allLabel}
          checked={all}
          onCheckedChange={(checked) => setSelected(checked ? tasks.map((task) => task.id) : [])}
        />
      </div>
      {tasks.map((task) => {
        const text = zh ? task.zh : task.en;
        return (
          <div key={task.id} className="mp:flex mp:items-center mp:gap-2">
            <Checkbox
              size="compact"
              label={text}
              name="tasks"
              value={task.id}
              checked={selected.includes(task.id)}
              onCheckedChange={(checked) =>
                setSelected((current) =>
                  checked
                    ? [...current.filter((id) => id !== task.id), task.id]
                    : current.filter((id) => id !== task.id),
                )
              }
            />
          </div>
        );
      })}
      <output className="mp:mt-1 mp:text-muted-foreground mp:text-label">
        {zh
          ? `已选择 ${selected.length} / ${tasks.length} 项`
          : `${selected.length} of ${tasks.length} selected`}
      </output>
    </fieldset>
  );
}
