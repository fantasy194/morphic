import { useState } from 'react';
import { Input } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const [value, setValue] = useState(zh ? '检查搜索流程' : 'Review the search flow');
  return (
    <Input
      clearable
      label={zh ? '任务名称' : 'Task name'}
      name="task"
      value={value}
      onValueChange={setValue}
      clearLabel={zh ? '清空任务名称' : 'Clear task name'}
      placeholder={zh ? '输入任务名称' : 'Name the task'}
      hint={zh ? '输入后，清空按钮从输入框中浮现。' : 'Enter a name to reveal the clear action.'}
    />
  );
}
