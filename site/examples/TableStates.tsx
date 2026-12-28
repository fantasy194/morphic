import { useState } from 'react';
import { Button, MorphicTable, type MorphicColumn } from '@fantasy194/morphic';

type Item = { id: string; title: string; owner: string };
const items: Item[] = [
  { id: 'A-01', title: 'Sketch the welcome screen', owner: 'Mina' },
  { id: 'A-02', title: 'Review the keyboard path', owner: 'Chen' },
  { id: 'A-03', title: 'Write the release notes', owner: 'Ari' },
];
type State = 'ready' | 'busy' | 'loading' | 'error' | 'empty';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [state, setState] = useState<State>('ready');
  const [compact, setCompact] = useState(false);
  const [message, setMessage] = useState('');
  const columns: MorphicColumn<Item>[] = [
    { id: 'title', label: zh ? '任务' : 'Task', value: (item) => item.title, width: 230 },
    { id: 'owner', label: zh ? '负责人' : 'Owner', value: (item) => item.owner, width: 130 },
    {
      id: 'note',
      label: zh ? '操作' : 'Action',
      value: () => '',
      width: 140,
      sortable: false,
      render: (item) => (
        <Button
          size="compact"
          variant="ghost"
          onClick={() => setMessage((zh ? '备注：' : 'Note: ') + item.id)}
        >
          {zh ? '备注' : 'Add note'}
        </Button>
      ),
    },
  ];
  const modes: [State, string, string][] = [
    ['ready', 'Ready', '正常'],
    ['busy', 'Refreshing', '刷新中'],
    ['loading', 'Loading', '加载中'],
    ['error', 'Error', '错误'],
    ['empty', 'Empty', '空状态'],
  ];
  return (
    <div style={{ display: 'grid', gap: 10, width: '100%' }}>
      <div
        role="group"
        aria-label={zh ? '模拟状态' : 'Simulated state'}
        style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}
      >
        {modes.map(([value, en, cn]) => (
          <Button
            size="compact"
            variant={state === value ? 'primary' : 'secondary'}
            key={value}
            aria-pressed={state === value}
            onClick={() => setState(value)}
          >
            {zh ? cn : en}
          </Button>
        ))}
        <Button
          size="compact"
          variant={compact ? 'primary' : 'secondary'}
          aria-pressed={compact}
          onClick={() => setCompact((value) => !value)}
        >
          {zh ? '紧凑行' : 'Compact rows'}
        </Button>
      </div>
      <MorphicTable
        label={zh ? '状态示例' : 'State example'}
        language={zh ? 'zh' : 'en'}
        rows={state === 'empty' ? [] : items}
        columns={columns}
        getRowId={(item) => item.id}
        density={compact ? 'compact' : 'default'}
        loading={state === 'loading'}
        busy={state === 'busy'}
        error={state === 'error' ? (zh ? '无法加载记录。' : 'Could not load the rows.') : undefined}
        onRetry={() => setState('ready')}
        empty={zh ? '还没有任务。' : 'There are no tasks yet.'}
        footer={zh ? '示例数据' : 'Example data'}
        defaultPageSize={2}
        pageSizes={[2, 3, 5]}
        onRowActivate={(item) => setMessage((zh ? '已操作：' : 'Activated: ') + item.id)}
      />
      <output aria-live="polite" aria-label={zh ? '最近操作' : 'Last action'}>
        {message}
      </output>
    </div>
  );
}
