import { useId, useState } from 'react';
import { MorphicCheckbox } from '@fantasy194/morphic';

const tasks = [
  { id: 'brief', en: 'Outline the brief', zh: '整理需求' },
  { id: 'design', en: 'Review the design', zh: '评审设计' },
  { id: 'launch', en: 'Prepare the release', zh: '准备发布' },
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [selected, setSelected] = useState<string[]>(['brief']);
  const uid = useId();
  const zh = locale.startsWith('zh');
  const all = selected.length === tasks.length ? true : selected.length ? 'mixed' : false;
  const allLabel = zh ? '选择全部任务' : 'Select all tasks';

  return (
    <fieldset
      style={{ display: 'grid', gap: 10, width: 'min(100%, 320px)', margin: 0, padding: 0, border: 0 }}
    >
      <legend style={{ marginBottom: 10, fontWeight: 650 }}>{zh ? '选择任务' : 'Choose tasks'}</legend>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          borderBottom: '1px solid var(--mp-line)',
          paddingBottom: 8,
        }}
      >
        <MorphicCheckbox
          id={`${uid}-all`}
          label={allLabel}
          checked={all}
          onCheckedChange={(checked) => setSelected(checked ? tasks.map((task) => task.id) : [])}
        />
        <label htmlFor={`${uid}-all`} style={{ cursor: 'pointer', fontWeight: 600 }}>
          {allLabel}
        </label>
      </div>
      {tasks.map((task) => {
        const text = zh ? task.zh : task.en;
        return (
          <div key={task.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MorphicCheckbox
              id={`${uid}-${task.id}`}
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
            <label htmlFor={`${uid}-${task.id}`} style={{ cursor: 'pointer' }}>
              {text}
            </label>
          </div>
        );
      })}
      <output style={{ marginTop: 4, color: 'var(--mp-muted)', fontSize: 13 }}>
        {zh
          ? `已选择 ${selected.length} / ${tasks.length} 项`
          : `${selected.length} of ${tasks.length} selected`}
      </output>
    </fieldset>
  );
}
