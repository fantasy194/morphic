import { useState } from 'react';
import { Menu } from '@fantasy194/morphic';

const taskNames = [
  ['TASK-01', 'Design onboarding', '设计新手引导'],
  ['TASK-02', 'Review accessibility', '检查无障碍'],
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [complete, setComplete] = useState<Record<string, boolean>>({ 'TASK-02': true });
  const [notice, setNotice] = useState('');
  return (
    <div className="mp:w-full mp:max-w-90">
      <table className="mp:w-full mp:border-collapse mp:text-start">
        <caption className="mp:pb-2.5 mp:text-start mp:font-bold mp:text-foreground">
          {zh ? '项目任务' : 'Project tasks'}
        </caption>
        <tbody>
          {taskNames.map(([id, en, cn]) => {
            const done = !!complete[id];
            return (
              <tr
                className="mp-data-row"
                key={id}
                tabIndex={0}
                style={{ borderTop: 'var(--mp-stroke-width, 1px) solid var(--mp-line)' }}
              >
                <td style={{ padding: '11px 8px', fontSize: 14, color: 'var(--mp-text)' }}>
                  {zh ? cn : en}
                  <div className="mp:text-muted-foreground mp:text-caption mp:mt-0.75">{id}</div>
                </td>
                <td
                  style={{ color: 'var(--mp-muted)', fontSize: 12, textAlign: 'end', whiteSpace: 'nowrap' }}
                >
                  {done ? (zh ? '已完成' : 'Done') : zh ? '进行中' : 'In progress'}
                </td>
                <td style={{ width: 40, textAlign: 'end' }}>
                  <Menu
                    contextual
                    label={zh ? `${id} 的操作` : `Actions for ${id}`}
                    items={[
                      { value: 'done', label: zh ? '标记完成' : 'Mark as done', disabled: done },
                      { value: 'reopen', label: zh ? '重新打开' : 'Reopen task', disabled: !done },
                    ]}
                    onSelect={(action) => {
                      const next = action === 'done';
                      setComplete((previous) => ({ ...previous, [id]: next }));
                      setNotice(
                        zh
                          ? `${id} 已${next ? '标记完成' : '重新打开'}`
                          : `${id} ${next ? 'marked done' : 'reopened'}`,
                      );
                    }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p
        aria-live="polite"
        className="mp:min-h-4.5 mp:mt-2.5 mp:mr-0 mp:mb-0 mp:ml-0 mp:text-muted-foreground mp:text-caption"
      >
        {notice ||
          (zh
            ? '打开行菜单，或在选中行时按 Shift+F10。'
            : 'Open a row menu or press Shift+F10 on a focused row.')}
      </p>
    </div>
  );
}
