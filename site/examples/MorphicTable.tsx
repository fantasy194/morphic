import { useState } from 'react';
import { MorphicTable, MorphicProgress, type MorphicColumn } from '@fantasy194/morphic';

type Task = { id: string; title: string; team: string; progress: number };

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [tasks, setTasks] = useState<Task[]>([
    { id: 'T-01', title: zh ? '检查键盘导航' : 'Review keyboard navigation', team: 'Design', progress: 65 },
    { id: 'T-02', title: zh ? '补充开发文档' : 'Write the developer guide', team: 'Content', progress: 25 },
    { id: 'T-03', title: zh ? '验证深色主题' : 'Test the dark theme', team: 'Design', progress: 80 },
    { id: 'T-04', title: zh ? '整理更新日志' : 'Prepare the changelog', team: 'Content', progress: 100 },
  ]);
  const columns: MorphicColumn<Task>[] = [
    {
      id: 'title',
      label: zh ? '任务' : 'Task',
      value: (row) => row.title,
      width: 260,
      editable: true,
      validate: (value) => (!value.trim() ? (zh ? '请输入任务名称' : 'Enter a task name') : undefined),
    },
    {
      id: 'team',
      label: zh ? '团队' : 'Team',
      value: (row) => row.team,
      width: 135,
      filterable: true,
      groupable: true,
      choices: [
        { value: 'Design', label: zh ? '设计' : 'Design' },
        { value: 'Content', label: zh ? '内容' : 'Content' },
      ],
    },
    {
      id: 'progress',
      label: zh ? '进度' : 'Progress',
      value: (row) => row.progress,
      width: 160,
      render: (row) => (
        <MorphicProgress
          label={row.title}
          value={row.progress}
          status={row.progress === 100 ? 'complete' : 'normal'}
        />
      ),
    },
  ];
  return (
    <MorphicTable
      label={zh ? '项目任务' : 'Project tasks'}
      language={zh ? 'zh' : 'en'}
      rows={tasks}
      columns={columns}
      getRowId={(row) => row.id}
      defaultSelectedIds={['T-02', 'T-03']}
      pageSize={3}
      onCellEdit={({ row, value }) => {
        setTasks((items) =>
          items.map((item) => (item.id === row.id ? { ...item, title: value.trim() } : item)),
        );
      }}
    />
  );
}
