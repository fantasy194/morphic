import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { MotionProvider } from '../../src/motion';
import { MorphicCell } from '../../src/table-cell';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function Checks() {
  const [title, setTitle] = React.useState('Plan release');
  const [asyncValue, setAsyncValue] = React.useState('Prepare notes');
  const [visible, setVisible] = React.useState(true);
  const [locked, setLocked] = React.useState(false);
  const [reduced, setReduced] = React.useState(false);
  const [exponent, setExponent] = React.useState(3);
  const [submits, setSubmits] = React.useState(0);
  const [calls, setCalls] = React.useState(0);
  const queuedValue = React.useRef('');
  const resolver = React.useRef<((accepted: boolean) => void) | null>(null);

  return (
    <MotionProvider reducedMotion={reduced} superellipse={exponent}>
      <main style={{ width: 'min(100%, 560px)', padding: 16, boxSizing: 'border-box' }}>
        <h1>Morphic cell checks</h1>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSubmits((n) => n + 1);
          }}
        >
          <table
            style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}
            aria-label="Tasks"
          >
            <thead>
              <tr>
                <th scope="col">Task</th>
                <th scope="col">Value from host</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <MorphicCell
                    label="Task title"
                    value={title}
                    onCommit={(next) => {
                      setCalls((n) => n + 1);
                      setTitle(next === 'redirect' ? 'Redirected' : next);
                    }}
                    validate={(next) => (next.trim() ? undefined : 'Enter a task title.')}
                  />
                </td>
                <td>
                  <output data-testid="title">{title}</output>
                </td>
              </tr>
              <tr>
                <td>
                  <MorphicCell label="Rejected task" value="Original" onCommit={() => false} />
                </td>
                <td>Rejects changes</td>
              </tr>
              <tr>
                <td>
                  <MorphicCell
                    label="Thrown task"
                    value="Original"
                    onCommit={() => {
                      throw new Error('demo rejection');
                    }}
                  />
                </td>
                <td>Throws</td>
              </tr>
              <tr>
                <td>
                  {visible && (
                    <MorphicCell
                      label="Async task"
                      value={asyncValue}
                      onCommit={(next) => {
                        queuedValue.current = next;
                        return new Promise<boolean>((resolve) => {
                          resolver.current = resolve;
                        });
                      }}
                    />
                  )}
                </td>
                <td>
                  <output data-testid="async-value">{asyncValue}</output>
                </td>
              </tr>
              <tr>
                <td>
                  <MorphicCell
                    label="Locked task"
                    value="Locked"
                    disabled
                    onCommit={() => {
                      throw new Error('disabled');
                    }}
                  />
                </td>
                <td>Disabled</td>
              </tr>
              <tr>
                <td>
                  <MorphicCell
                    label="Dynamic task"
                    value="Pause safely"
                    disabled={locked}
                    onCommit={() => true}
                  />
                </td>
                <td>Can become disabled</td>
              </tr>
            </tbody>
          </table>
          <button type="submit">Submit form</button>
          <output data-testid="submits">{submits}</output>
          <output data-testid="calls">{calls}</output>
        </form>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
          <button
            type="button"
            onClick={() => {
              setAsyncValue(queuedValue.current);
              resolver.current?.(true);
              resolver.current = null;
            }}
          >
            Accept async
          </button>
          <button
            type="button"
            onClick={() => {
              resolver.current?.(false);
              resolver.current = null;
            }}
          >
            Reject async
          </button>
          <button type="button" onClick={() => setTitle('Changed by host')}>
            External update
          </button>
          <button type="button" onClick={() => setVisible((current) => !current)}>
            Toggle async cell
          </button>
          <button type="button" onClick={() => setLocked((current) => !current)}>
            Toggle disabled
          </button>
          <button type="button" onClick={() => setReduced((current) => !current)}>
            Toggle reduced motion
          </button>
          <button type="button" onClick={() => setExponent(5)}>
            Exponent 5
          </button>
          <button
            type="button"
            onClick={() => {
              document.documentElement.dataset.mpTheme =
                document.documentElement.dataset.mpTheme === 'dark' ? 'light' : 'dark';
            }}
          >
            Toggle theme
          </button>
        </div>
        <section aria-label="Narrow cell" style={{ width: 110, marginTop: 20 }}>
          <MorphicCell label="Narrow task" value="A longer task title" onCommit={() => false} />
        </section>
      </main>
    </MotionProvider>
  );
}

const root = document.getElementById('root')!;
const checks = <Checks />;
if (new URLSearchParams(window.location.search).has('hydrate')) {
  root.innerHTML = renderToString(checks);
  root.setAttribute('data-hydration-errors', '0');
  hydrateRoot(root, checks, {
    onRecoverableError: () => root.setAttribute('data-hydration-errors', '1'),
  });
} else {
  createRoot(root).render(checks);
}
