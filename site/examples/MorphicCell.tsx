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
      style={{ width: '100%', maxWidth: 440, borderCollapse: 'collapse', textAlign: 'left' }}
    >
      <thead>
        <tr style={{ color: 'var(--mp-muted)', fontSize: 12 }}>
          <th scope="col">{zh ? '任务' : 'Task'}</th>
          <th scope="col" style={{ width: 88 }}>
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
          <td style={{ color: 'var(--mp-muted)', paddingInline: 8 }}>{zh ? '林' : 'Lin'}</td>
        </tr>
      </tbody>
    </table>
  );
}
