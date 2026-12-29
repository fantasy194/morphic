import { useMemo, useState } from 'react';
import {
  Badge,
  MorphicProgress,
  MorphicTable,
  Icon,
  Tooltip,
  type MorphicColumn,
  type MorphicTableAction,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import './tasks.css';

const statuses = {
  active: ['In progress', '进行中'],
  planned: ['Planned', '待开始'],
  blocked: ['Blocked', '受阻'],
  done: ['Done', '已完成'],
};
const statusStyles = {
  active: { tone: 'accent', icon: 'clock-3' },
  planned: { tone: 'neutral', icon: 'calendar-days' },
  blocked: { tone: 'danger', icon: 'circle-alert' },
  done: { tone: 'success', icon: 'circle-check' },
} as const;
const teams = {
  Design: ['Design', '设计'],
  Engineering: ['Engineering', '研发'],
  Content: ['Content', '内容'],
  QA: ['QA', '测试'],
};
const priorities = { high: ['High', '高'], medium: ['Medium', '中'], low: ['Low', '低'] };
const priorityIcons = { high: 'signal-high', medium: 'signal-medium', low: 'signal-low' } as const;
type State = keyof typeof statuses;
type Task = {
  id: string;
  title: string;
  team: keyof typeof teams;
  status: State;
  priority: keyof typeof priorities;
  progress: number;
  points: number;
  history: string[];
};

const seed: [string, string, Task['team'], State, Task['priority'], number, number][] = [
  ['Map the sign-up flow', '梳理注册流程', 'Design', 'active', 'high', 65, 5],
  ['Define the search API', '定义搜索接口', 'Engineering', 'active', 'high', 40, 8],
  ['Write empty states', '撰写空状态文案', 'Content', 'planned', 'medium', 0, 2],
  ['Audit keyboard shortcuts', '检查键盘快捷键', 'QA', 'blocked', 'high', 35, 3],
  ['Build the icon set', '绘制图标集', 'Design', 'done', 'low', 100, 5],
  ['Check mobile layouts', '验收移动端布局', 'QA', 'active', 'medium', 80, 3],
  ['Connect activity feed', '接入动态消息流', 'Engineering', 'planned', 'medium', 0, 8],
  ['Prepare release notes', '整理发布说明', 'Content', 'active', 'low', 25, 2],
  ['Test sign-in recovery', '测试登录恢复流程', 'QA', 'planned', 'high', 0, 3],
  ['Review color contrast', '检查色彩对比度', 'Design', 'done', 'medium', 100, 2],
  ['Localize the help center', '翻译帮助中心', 'Content', 'blocked', 'low', 60, 5],
  ['Add import validation', '补充导入校验', 'Engineering', 'done', 'high', 100, 8],
  ['Simplify account settings', '简化账户设置', 'Design', 'active', 'medium', 50, 3],
  ['Write the onboarding guide', '编写上手指南', 'Content', 'done', 'medium', 100, 3],
  ['Test offline recovery', '验证断网恢复', 'QA', 'active', 'high', 45, 5],
  ['Cache recent searches', '缓存最近搜索', 'Engineering', 'planned', 'low', 0, 2],
  ['Polish export dialogs', '优化导出弹窗', 'Design', 'active', 'low', 90, 3],
  ['Check translated labels', '检查多语言标签', 'QA', 'planned', 'medium', 0, 3],
  ['Restore saved filters', '恢复已保存的筛选', 'Engineering', 'blocked', 'high', 70, 5],
  ['Write status messages', '撰写状态提示', 'Content', 'done', 'low', 100, 2],
  ['Test bulk updates', '验证批量更新', 'QA', 'done', 'high', 100, 5],
  ['Design the print view', '设计打印视图', 'Design', 'planned', 'low', 0, 2],
  ['Connect the export queue', '接入导出队列', 'Engineering', 'active', 'medium', 55, 8],
  ['Review the glossary', '审校术语表', 'Content', 'done', 'low', 100, 2],
];
const rowId = (row: Task) => row.id;

export default function Tasks({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const loc = zh ? 1 : 0;
  const [rows, setRows] = useState<Task[]>(() =>
    seed.map(([en, cn, team, status, priority, progress, points], i) => ({
      id: 'MT-' + (142 - i),
      title: zh ? cn : en,
      team,
      status,
      priority,
      progress,
      points,
      history: [zh ? '创建任务' : 'Created', teams[team][loc], statuses[status][loc]],
    })),
  );
  const columns = useMemo<MorphicColumn<Task>[]>(() => {
    const priorityOrder = Object.keys(priorities);
    const choices = (labels: Record<string, string[]>) =>
      Object.entries(labels).map(([value, text]) => ({ value, label: text[loc] }));
    return [
      {
        id: 'title',
        label: zh ? '任务' : 'Task',
        width: 260,
        value: (row) => row.title,
        editable: true,
        validate: (value) =>
          !value.trim()
            ? zh
              ? '请输入任务名称'
              : 'Enter a task name'
            : value.trim().length > 80
              ? zh
                ? '最多 80 个字符'
                : 'Use 80 characters or fewer'
              : undefined,
        render: (row) => (
          <span className="task-name mp:grid mp:gap-0.5 mp:leading-[1.3]">
            <Tooltip content={row.title} overflowOnly>
              <strong tabIndex={0} className="mp:font-emphasis mp:truncate">
                {row.title}
              </strong>
            </Tooltip>
            <small className="mp:text-muted-foreground mp:text-[11px]">{row.id}</small>
          </span>
        ),
      },
      {
        id: 'team',
        label: zh ? '团队' : 'Team',
        width: 140,
        value: (row) => row.team,
        groupable: true,
        filterable: true,
        choices: choices(teams),
      },
      {
        id: 'status',
        label: zh ? '状态' : 'Status',
        width: 138,
        value: (row) => row.status,
        groupable: true,
        filterable: true,
        choices: choices(statuses),
        render: (row) => (
          <Badge
            className="task-state"
            data-state={row.status}
            tone={statusStyles[row.status].tone}
            icon={<Icon name={statusStyles[row.status].icon} size={14} />}
          >
            {statuses[row.status][loc]}
          </Badge>
        ),
      },
      {
        id: 'priority',
        label: zh ? '优先级' : 'Priority',
        width: 128,
        value: (row) => row.priority,
        groupable: true,
        filterable: true,
        choices: choices(priorities),
        compare: (a, b) => priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority),
        render: (row) => (
          <span className="task-priority mp:inline-flex mp:items-center mp:gap-1.75 mp:text-label">
            <Icon name={priorityIcons[row.priority]} size={14} />
            {priorities[row.priority][loc]}
          </span>
        ),
      },
      { id: 'points', label: zh ? '点数' : 'Points', width: 106, align: 'end', value: (row) => row.points },
      {
        id: 'progress',
        label: zh ? '进度' : 'Progress',
        width: 172,
        value: (row) => row.progress,
        render: (row) => (
          <MorphicProgress
            value={row.progress}
            label={row.title}
            statusLabel={statuses[row.status][loc]}
            status={row.status === 'done' ? 'complete' : row.status === 'blocked' ? 'blocked' : 'normal'}
          />
        ),
      },
    ];
  }, [loc, zh]);

  function update(targets: readonly Task[], event: string, move: (row: Task) => Partial<Task> | null) {
    const ids = new Set(targets.map(rowId));
    setRows((current) =>
      current.map((row) => {
        if (!ids.has(row.id)) return row;
        const changes = move(row);
        return changes ? { ...row, ...changes, history: [...row.history, event] } : row;
      }),
    );
  }

  const complete = zh ? '完成' : 'Complete';
  const reopen = zh ? '重新打开' : 'Reopen';
  const advance = zh ? '推进 10%' : 'Advance 10%';
  const actions: MorphicTableAction<Task>[] = [
    {
      id: 'complete',
      label: complete,
      disabled: (items) => items.every((row) => row.status === 'done'),
      onSelect: (items) =>
        update(items, complete, (row) => (row.status === 'done' ? null : { status: 'done', progress: 100 })),
    },
    {
      id: 'reopen',
      label: reopen,
      disabled: (items) => items.every((row) => row.status !== 'done'),
      onSelect: (items) =>
        update(items, reopen, (row) => (row.status === 'done' ? { status: 'active', progress: 90 } : null)),
    },
    {
      id: 'advance',
      label: advance,
      scope: 'row',
      disabled: (items) => items[0].status === 'done' || items[0].status === 'blocked',
      onSelect: (items) =>
        update(items, advance, (row) => ({
          progress: Math.min(100, row.progress + 10),
          status: row.progress >= 90 ? 'done' : 'active',
        })),
    },
  ];
  return (
    <MorphicTable
      label={zh ? '项目任务' : 'Project tasks'}
      language={zh ? 'zh' : 'en'}
      searchPlaceholder={zh ? '搜索任务或编号' : 'Search tasks or IDs'}
      columns={columns}
      rows={rows}
      getRowId={rowId}
      actions={actions}
      quickFilter="status"
      defaultSelectedIds={['MT-141', 'MT-140', 'MT-137']}
      onCellEdit={({ row, value }) => {
        const title = value.trim();
        if (title !== row.title) update([row], (zh ? '重命名为 ' : 'Renamed to ') + title, () => ({ title }));
      }}
      renderDetails={(row) => (
        <div className="task-details mp:flex mp:gap-y-3 mp:gap-x-6 mp:flex-wrap mp:items-baseline mp:pt-2 mp:pr-0 mp:pb-2 mp:pl-0 mp:text-label">
          <strong className="mp:font-emphasis">
            {zh ? '任务动态' : 'Activity'} · {row.id}
          </strong>
          <ol className="mp:flex mp:flex-wrap mp:gap-y-2 mp:gap-x-4.5 mp:m-0 mp:p-0 mp:list-none">
            {row.history.map((text, i) => (
              <li
                key={i}
                className="mp:flex mp:items-baseline mp:gap-2 mp:wrap-anywhere mp:text-muted-foreground"
              >
                {text}
              </li>
            ))}
          </ol>
        </div>
      )}
    />
  );
}
