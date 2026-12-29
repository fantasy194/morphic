import { useState } from 'react';
import { MorphicCell } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [titles, setTitles] = useState({
    en: 'Prepare the project brief',
    zh: '准备项目说明',
  });
  const language = zh ? 'zh' : 'en';
  const title = titles[language];
  return (
    <table
      aria-label={zh ? '项目任务' : 'Project tasks'}
      className="mp:w-full mp:max-w-110 mp:border-collapse mp:text-left"
    >
      <thead>
        <tr className="mp:text-muted-foreground mp:text-caption">
          <th scope="col">{zh ? '任务' : 'Task'}</th>
          <th scope="col" className="mp:w-22">
            {zh ? '负责人' : 'Owner'}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <MorphicCell
              label={zh ? '任务名称' : 'Task title'}
              value={title}
              language={language}
              onCommit={(next) => setTitles((current) => ({ ...current, [language]: next }))}
              validate={(next) => (next.trim() ? undefined : zh ? '请输入任务名称。' : 'Enter a task title.')}
            />
          </td>
          <td className="mp:text-muted-foreground mp:px-2">{zh ? '微光' : 'Halo'}</td>
        </tr>
      </tbody>
    </table>
  );
}
