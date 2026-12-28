import { useMemo, useState } from 'react';
import { Button, MorphicTable, type MorphicColumn, type MorphicTableView } from '@fantasy194/morphic';

type Item = { id: string; title: string; titleZh: string; status: 'ready' | 'review' };
const source: Item[] = [
  { id: 'P-01', title: 'Write the brief', titleZh: '编写需求', status: 'ready' },
  { id: 'P-02', title: 'Map the journey', titleZh: '梳理流程', status: 'review' },
  { id: 'P-03', title: 'Draw the layout', titleZh: '绘制布局', status: 'ready' },
  { id: 'P-04', title: 'Review the copy', titleZh: '评审文案', status: 'review' },
  { id: 'P-05', title: 'Build the form', titleZh: '实现表单', status: 'ready' },
  { id: 'P-06', title: 'Check contrast', titleZh: '检查对比度', status: 'review' },
  { id: 'P-07', title: 'Test keyboard access', titleZh: '测试键盘操作', status: 'ready' },
  { id: 'P-08', title: 'Prepare the guide', titleZh: '准备指南', status: 'review' },
  { id: 'P-09', title: 'Verify the release', titleZh: '验证发布', status: 'ready' },
];
const initial: MorphicTableView = {
  query: '',
  filters: {},
  sort: null,
  page: 1,
  groupBy: null,
  columnOrder: [],
};

/** A local response simulation: replace the calculation with a host-owned request. */
export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [view, setView] = useState(initial);
  const [size, setSize] = useState(3);
  const [selected, setSelected] = useState<string[]>([]);
  const [cache, setCache] = useState(false);
  const [refuseSize, setRefuseSize] = useState(false);
  const [message, setMessage] = useState('');
  const columns: MorphicColumn<Item>[] = [
    {
      id: 'title',
      label: zh ? '任务' : 'Task',
      value: (item) => (zh ? item.titleZh : item.title),
      width: 230,
    },
    {
      id: 'status',
      label: zh ? '状态' : 'Status',
      value: (item) => item.status,
      filterable: true,
      width: 150,
      choices: [
        { value: 'ready', label: zh ? '待处理' : 'Ready' },
        { value: 'review', label: zh ? '评审中' : 'In review' },
      ],
    },
  ];
  const response = useMemo(() => {
    const words = view.query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const searched = source.filter((item) =>
      words.every((word) =>
        `${item.id} ${item.title} ${item.titleZh} ${item.status} ${item.status === 'ready' ? '待处理' : '评审中'}`
          .toLocaleLowerCase()
          .includes(word),
      ),
    );
    const counts = {
      ready: searched.filter((item) => item.status === 'ready').length,
      review: searched.filter((item) => item.status === 'review').length,
    };
    const selectedStatuses = view.filters.status ?? [];
    const matching = searched.filter(
      (item) => !selectedStatuses.length || selectedStatuses.includes(item.status),
    );
    if (view.sort) {
      const { column, direction } = view.sort;
      matching.sort((a, b) => {
        const left = column === 'status' ? a.status : zh ? a.titleZh : a.title;
        const right = column === 'status' ? b.status : zh ? b.titleZh : b.title;
        return left.localeCompare(right, zh ? 'zh' : 'en') * (direction === 'asc' ? 1 : -1);
      });
    }
    return {
      rows: matching.slice((view.page - 1) * size, view.page * size),
      total: matching.length,
      counts,
      quickTotal: searched.length,
    };
  }, [view, size, zh]);
  return (
    <div style={{ display: 'grid', gap: 10, width: '100%' }}>
      <p style={{ margin: 0, color: 'var(--mp-muted)', fontSize: 13 }}>
        {zh
          ? '用本地数据模拟服务端响应；请求状态由宿主控制。'
          : 'A local simulation of a server response; the host owns the request state.'}
      </p>
      <Button
        size="compact"
        variant={cache ? 'primary' : 'secondary'}
        aria-pressed={cache}
        onClick={() => setCache((value) => !value)}
        style={{ justifySelf: 'start' }}
      >
        {zh ? '提供跨页选中行缓存' : 'Provide selected-row cache'}
      </Button>
      <Button
        size="compact"
        variant={refuseSize ? 'primary' : 'secondary'}
        aria-pressed={refuseSize}
        onClick={() => setRefuseSize((value) => !value)}
        style={{ justifySelf: 'start' }}
      >
        {zh ? '拒绝每页条数更改' : 'Refuse page size changes'}
      </Button>
      <MorphicTable
        label={zh ? '远程任务' : 'Remote tasks'}
        language={zh ? 'zh' : 'en'}
        rows={response.rows}
        getRowId={(item) => item.id}
        columns={columns}
        view={view}
        onViewChange={setView}
        pageSize={size}
        onPageSizeChange={(next) => {
          if (!refuseSize) {
            setSize(next);
            setView((previous) => ({ ...previous, page: 1 }));
          }
        }}
        pageSizes={[3, 5, 10]}
        manual={{ total: response.total, quickCounts: response.counts, quickTotal: response.quickTotal }}
        quickFilter="status"
        selectedIds={selected}
        onSelectionChange={setSelected}
        selectedRows={cache ? source.filter((item) => selected.includes(item.id)) : undefined}
        actions={[
          {
            id: 'review',
            label: zh ? '查看选中项' : 'Review selected',
            scope: 'selection',
            onSelect: (rows) => setMessage(rows.map((row) => row.id).join(', ')),
          },
        ]}
      />
      <output aria-label={zh ? '选中记录' : 'Selected records'} aria-live="polite">
        {message}
      </output>
    </div>
  );
}
