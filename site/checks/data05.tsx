import { StrictMode, useEffect, useState } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
  Button,
  MotionProvider,
  MorphicTable,
  type MorphicTableView,
  type MorphicColumn,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

type Entry = { id: string; title: string; kind: string; score: number };
const records: Entry[] = [
  { id: 'one', title: 'Design icons', kind: 'Design', score: 8 },
  { id: 'two', title: 'Import labels', kind: 'Dev', score: 2 },
  { id: 'three', title: 'Review screens', kind: 'Design', score: 1 },
  { id: 'four', title: 'Verify queries', kind: 'Dev', score: 3 },
];
const columns: MorphicColumn<Entry>[] = [
  { id: 'title', label: 'Task', value: (row) => row.title, editable: true, width: 240 },
  { id: 'kind', label: 'Team', value: (row) => row.kind, groupable: true, filterable: true },
  { id: 'score', label: 'Score', value: (row) => row.score, width: 120 },
];
const defaults: MorphicTableView = {
  query: '',
  page: 1,
  filters: {},
  sort: null,
  columnOrder: [],
  groupBy: null,
};
const key = (row: Entry) => row.id;
function App() {
  const [locked, setLocked] = useState(true);
  const [mode, setMode] = useState('ready');
  const [request, setRequest] = useState('');
  const [view, setView] = useState(defaults);
  const [ids, setIds] = useState<string[]>(['two', 'missing']);
  const [resolve, setResolve] = useState<((accepted: boolean) => void) | null>(null);
  const [rows, setRows] = useState(records);
  useEffect(() => {
    document.documentElement.dataset.ready = 'true';
  }, []);
  return (
    <main>
      <h1>Table checks</h1>
      <Button onClick={() => setLocked(!locked)}>{locked ? 'Accept changes' : 'Refuse changes'}</Button>
      {['ready', 'empty', 'loading', 'failed', 'reduced'].map((value) => (
        <Button key={value} onClick={() => setMode(value)}>
          {value}
        </Button>
      ))}
      <Button
        onClick={() => {
          setMode('multi');
          setView({ ...defaults, filters: { kind: ['Design', 'Dev', 'Dev'] } });
        }}
      >
        Two teams
      </Button>
      <Button onClick={() => setView({ ...defaults, filters: { kind: ['Design'] } })}>One facet</Button>
      <Button onClick={() => setMode('defer')}>Defer saves</Button>
      <Button disabled={!resolve} onClick={() => resolve?.(false)}>
        Reject pending
      </Button>
      <Button disabled={!resolve} onClick={() => resolve?.(true)}>
        Accept pending
      </Button>
      <p data-testid="requests">{request}</p>
      <MotionProvider reducedMotion={mode === 'reduced'}>
        <MorphicTable
          label="Tasks"
          rows={mode === 'empty' ? [] : rows}
          getRowId={key}
          columns={columns}
          quickFilter={mode === 'multi' ? 'kind' : undefined}
          loading={mode === 'loading'}
          error={mode === 'failed' ? 'Unable to load tasks' : undefined}
          view={view}
          onViewChange={(next) => {
            setRequest(JSON.stringify(next));
            if (!locked) setView(next);
          }}
          selectedIds={ids}
          onSelectionChange={(next) => {
            setRequest(next.join(','));
            if (!locked) setIds(next);
          }}
          actions={[
            {
              id: 'archive',
              label: 'Archive',
              destructive: true,
              onSelect: (items) => setRequest(items.map(key).join(',')),
            },
          ]}
          onCellEdit={async ({ row, value }) => {
            setRequest(value);
            if (locked) return false;
            if (mode === 'defer') {
              const accepted = await new Promise<boolean>((end) => setResolve(() => end));
              setResolve(null);
              if (!accepted) return false;
            }
            setRows((previous) =>
              previous.map((item) => (item.id === row.id ? { ...item, title: value } : item)),
            );
          }}
          pageSize={2}
          renderDetails={(row) => <a href={'#' + row.id}>{row.title} details</a>}
        />
      </MotionProvider>
    </main>
  );
}
const root = document.getElementById('root')!;
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);
root.innerHTML = renderToString(app);
hydrateRoot(root, app, {
  onRecoverableError: (error) => {
    document.documentElement.dataset.hydrationError = String(error);
  },
});
