import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { MotionProvider } from '@fantasy194/morphic';
import { useTableColumns } from '../../src/components/data/table/table-columns.js';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

const definitions = [
  { id: 'task', label: 'Task', groupable: false },
  { id: 'status', label: 'Status', groupable: true },
  { id: 'owner', label: 'Owner', groupable: true },
  { id: 'estimate', label: 'Estimate', groupable: false },
] as const;

function Fixture({
  rejected = false,
  initialOrder = definitions.map((column) => column.id),
  fixtureName,
}: {
  rejected?: boolean;
  initialOrder?: string[];
  fixtureName?: string;
}) {
  const tableRef = React.useRef<HTMLTableElement>(null);
  const [order, setOrder] = React.useState<string[]>(initialOrder);
  const [groupBy, setGroupBy] = React.useState<string | null>(null);
  const [sort, setSort] = React.useState('task');
  const columns = order.map((id) => definitions.find((column) => column.id === id)!);
  const { groupZone, header, overlay } = useTableColumns({
    columns,
    groupBy,
    language: 'en',
    tableRef,
    onReorder: (next) => {
      if (!rejected) setOrder(next);
    },
    onGroupChange: (next) => {
      if (!rejected) setGroupBy(next);
    },
  });
  return (
    <section
      className="fixture"
      aria-label={fixtureName ?? (rejected ? 'Host refuses changes' : 'Task table')}
    >
      <h2>{fixtureName ?? (rejected ? 'Host refuses changes' : 'Task table')}</h2>
      {groupZone}
      <div className="fixture-scroll">
        <table ref={tableRef}>
          <thead>
            <tr>
              {columns.map((column) =>
                header(
                  column.id,
                  <button
                    type="button"
                    className="sort"
                    onClick={() => setSort(column.id)}
                    aria-label={'Sort ' + column.label}
                  >
                    {column.label}
                  </button>,
                  { className: 'fixture-head', 'aria-sort': sort === column.id ? 'ascending' : 'none' },
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {['Discover', 'Prototype', 'Validate'].map((row, index) => (
              <tr key={row}>
                {columns.map((column) => (
                  <td key={column.id}>
                    {column.id === 'task'
                      ? row
                      : column.id === 'status'
                        ? ['Ready', 'Active', 'Done'][index]
                        : column.id === 'owner'
                          ? ['Lena', 'Mika', 'Sam'][index]
                          : [3, 5, 2][index]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {overlay}
      <output data-testid={rejected ? 'reject-order' : 'order'}>{order.join(',')}</output>
      <output data-testid={rejected ? 'reject-group' : 'group'}>{groupBy ?? 'none'}</output>
    </section>
  );
}

function App() {
  const [theme, setTheme] = React.useState<'light' | 'dark'>('light');
  const [shape, setShape] = React.useState(3);
  const [reduced, setReduced] = React.useState(false);
  const [attraction, setAttraction] = React.useState(0.65);
  const [fusionBlur, setFusionBlur] = React.useState(4);
  return (
    <MotionProvider
      superellipse={shape}
      reducedMotion={reduced}
      attraction={attraction}
      fusionBlur={fusionBlur}
    >
      <main data-mp-theme={theme}>
        <div className="settings">
          <button type="button" onClick={() => setTheme((value) => (value === 'light' ? 'dark' : 'light'))}>
            Toggle theme
          </button>
          <button type="button" onClick={() => setShape((value) => (value === 3 ? 5 : 3))}>
            Change shape
          </button>
          <button type="button" onClick={() => setReduced((value) => !value)}>
            Reduce motion
          </button>
          <button type="button" onClick={() => setAttraction((value) => (value === 0 ? 0.65 : 0))}>
            Toggle attraction
          </button>
          <button type="button" onClick={() => setFusionBlur((value) => (value === 0 ? 10 : 0))}>
            Toggle fusion blur
          </button>
        </div>
        <Fixture />
        <Fixture rejected />
        <details>
          <summary>Additional column states</summary>
          <Fixture fixtureName="One column" initialOrder={['status']} />
          <Fixture fixtureName="One non-groupable column" initialOrder={['task']} />
          <Fixture fixtureName="No groupable columns" initialOrder={['task', 'estimate']} />
          <Fixture fixtureName="No columns" initialOrder={[]} />
        </details>
      </main>
    </MotionProvider>
  );
}

const root = document.getElementById('root')!;
createRoot(root).render(<App />);

const sheet = document.createElement('style');
sheet.textContent = `
  * { box-sizing: border-box }
  body { margin:0; font:14px/1.4 system-ui }
  main { min-height:100vh; background:var(--mp-bg); color:var(--mp-text); padding:24px }
  .settings { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:16px }
  .fixture { max-width:800px; padding:16px; background:var(--mp-panel); margin-bottom:20px; border:1px solid var(--mp-line); border-radius:14px }
  .fixture h2 { margin:0 0 12px; font-size:16px }
  .fixture-scroll { overflow:auto; max-width:100% }
  table { border-collapse:collapse; width:100%; min-width:640px; margin-top:4px; }
  th,td { border-bottom:1px solid var(--mp-line); text-align:left; width:25%; padding:6px 10px; }
  th { color:var(--mp-muted); font-size:12px }
  td { height:42px }
  button, select { font:inherit }
  .sort { border:0; background:none; color:inherit; padding:4px; cursor:pointer }
  output { display:block; font-size:12px; color:var(--mp-muted); margin-top:3px }
  @media(max-width:400px){ main{padding:10px}.fixture{padding:10px} }
`;
document.head.appendChild(sheet);
