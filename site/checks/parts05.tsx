import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { MotionProvider } from '../../src/motion.js';
import { MorphicContextMenu, MorphicPagination, MorphicProgress } from '../../src/table-parts.js';
import ContextExample from '../examples/MorphicContextMenu.js';
import PaginationExample from '../examples/MorphicPagination.js';
import ProgressExample from '../examples/MorphicProgress.js';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

const actions = [
  { id: 'inspect', label: 'Inspect task' },
  { id: 'copy', label: 'Copy task ID' },
  { id: 'unavailable', label: 'Unavailable action', disabled: true },
  { id: 'remove', label: 'Remove task', destructive: true },
];

function Fixture() {
  const [page, setPage] = React.useState(1);
  const [pageCount, setPageCount] = React.useState(20);
  const [progress, setProgress] = React.useState(28);
  const [status, setStatus] = React.useState<'normal' | 'complete' | 'blocked' | 'paused'>('normal');
  const [lastAction, setLastAction] = React.useState('none');
  const [reduced, setReduced] = React.useState(false);
  const [shape, setShape] = React.useState(3);
  const [theme, setTheme] = React.useState<'light' | 'dark'>('light');

  return (
    <MotionProvider reducedMotion={reduced} superellipse={shape}>
      <div
        data-mp-theme={theme}
        style={{ padding: 16, minHeight: '100vh', background: 'var(--mp-bg)', color: 'var(--mp-text)' }}
      >
        <h1>Data parts fixture</h1>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" onClick={() => setReduced((current) => !current)}>
            {reduced ? 'Motion enabled' : 'Reduce motion'}
          </button>
          <button
            type="button"
            onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
          >
            Switch theme
          </button>
          <button type="button" onClick={() => setShape(5)}>
            Square profile
          </button>
          <button type="button" onClick={() => setPageCount(10000)}>
            Many pages
          </button>
          <button
            type="button"
            onClick={() => {
              setPageCount(0);
              setPage(0);
            }}
          >
            Empty pages
          </button>
          <button
            type="button"
            onClick={() => {
              setPageCount(20);
              setPage(1);
            }}
          >
            Reset pages
          </button>
          <button type="button" onClick={() => setProgress(83)}>
            Progress 83
          </button>
          <button
            type="button"
            onClick={() => {
              setProgress(100);
              setStatus('complete');
            }}
          >
            Complete
          </button>
          <button
            type="button"
            onClick={() => {
              setProgress(45);
              setStatus('blocked');
            }}
          >
            Block
          </button>
        </div>
        <h2>Pagination</h2>
        <section aria-label="Accepted pages" style={{ width: 'min(260px, 100%)' }}>
          <MorphicPagination page={page} pageCount={pageCount} onPageChange={setPage} />
        </section>
        <section aria-label="Refused pages">
          <MorphicPagination page={1} pageCount={8} onPageChange={() => {}} />
        </section>
        <h2>Progress</h2>
        <div style={{ width: 140 }}>
          <MorphicProgress label="Task progress" value={progress} status={status} statusLabel={status} />
        </div>
        <div style={{ width: 140 }}>
          <MorphicProgress label="Unbounded progress" value={140} />
          <MorphicProgress label="Invalid progress" value={Number.NaN} />
        </div>
        <h2>Row menu</h2>
        <p>
          Last action <output data-testid="action">{lastAction}</output>
        </p>
        <button type="button" data-testid="outside">
          Outside action
        </button>
        <div
          style={{
            width: 'min(320px, 100%)',
            height: 88,
            overflow: 'auto',
            border: '1px solid var(--mp-line)',
          }}
        >
          <table data-testid="table" style={{ width: 500, borderCollapse: 'collapse' }}>
            <caption>Tasks</caption>
            <thead>
              <tr>
                <th>Task</th>
                <th>Draft</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr tabIndex={0} data-testid="row">
                <td>Compose report</td>
                <td>
                  <input aria-label="Row draft" defaultValue="Draft" />
                </td>
                <td>
                  <MorphicContextMenu label="Actions for M-001" actions={actions} onAction={setLastAction} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div style={{ height: '85vh' }} />
        <p>End of fixture</p>
      </div>
    </MotionProvider>
  );
}

function Examples({ locale }: { locale: string }) {
  return (
    <MotionProvider>
      <div style={{ padding: 12, display: 'grid', gap: 28, background: 'var(--mp-bg)' }}>
        <section aria-label="Pagination example">
          <PaginationExample locale={locale} />
        </section>
        <section aria-label="Progress example">
          <ProgressExample locale={locale} />
        </section>
        <section aria-label="Row menu example">
          <ContextExample locale={locale} />
        </section>
      </div>
    </MotionProvider>
  );
}

const exampleLocale = new URLSearchParams(location.search).get('examples');
createRoot(document.getElementById('root')!).render(
  exampleLocale ? <Examples locale={exampleLocale} /> : <Fixture />,
);
