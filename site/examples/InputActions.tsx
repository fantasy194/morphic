import { useRef, useState } from 'react';
import { Icon, Input, Switch } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const field = useRef<HTMLInputElement>(null);
  const [task, setTask] = useState(zh ? '检查键盘操作' : 'Review layout');
  const [added, setAdded] = useState('');
  const [clearable, setClearable] = useState(true);
  const [action, setAction] = useState(true);

  function addTask() {
    if (!action || !task.trim()) return;
    setAdded(task.trim());
    setTask('');
    field.current?.focus();
  }

  return (
    <form
      style={{ width: '100%', display: 'grid', gap: 12 }}
      onSubmit={(event) => {
        event.preventDefault();
        addTask();
      }}
    >
      <Input
        ref={field}
        name="task"
        label={zh ? '新任务' : 'New task'}
        placeholder={zh ? '输入任务名称' : 'Name the task'}
        value={task}
        onValueChange={setTask}
        clearable={clearable}
        clearLabel={zh ? '清空名称' : 'Clear name'}
        endAction={
          action
            ? {
                label: zh ? '添加任务' : 'Add task',
                disabled: !task.trim(),
                onClick: addTask,
                icon: <Icon name="plus" size={18} />,
              }
            : undefined
        }
      />
      <div style={{ display: 'flex', gap: '0 20px', flexWrap: 'wrap' }}>
        <Switch label="clearable" checked={clearable} onCheckedChange={setClearable} />
        <Switch label="endAction" checked={action} onCheckedChange={setAction} />
      </div>
      <output style={{ color: 'var(--mp-muted)', fontSize: 13, overflowWrap: 'anywhere' }}>
        {added && (zh ? `已添加「${added}」` : `Added “${added}”`)}
      </output>
    </form>
  );
}
