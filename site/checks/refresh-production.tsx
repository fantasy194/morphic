import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { MotionProvider } from '../../src/motion';
import { RefreshControl } from '../../src/refresh-control';
import Example from '../examples/RefreshControl';
import '../../src/styles.css';
import '../../src/refresh-control.css';

document.body.style.background = 'var(--mp-bg)';

function Checks() {
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [last, setLast] = React.useState<number | null>(Date.UTC(2025, 0, 2, 3, 4));
  const [deadline, setDeadline] = React.useState<number | null>(null);
  const [paused, setPaused] = React.useState(false);
  const [active, setActive] = React.useState(true);
  const [count, setCount] = React.useState(0);
  const [language, setLanguage] = React.useState<'en' | 'zh'>('en');
  return (
    <MotionProvider>
      <main style={{ display: 'grid', justifyItems: 'start', gap: 12, padding: 16 }}>
        <RefreshControl
          onRefresh={() => {
            setCount((value) => value + 1);
            setPending(true);
          }}
          pending={pending}
          error={error}
          lastSuccessAt={last}
          nextRefreshAt={deadline}
          paused={paused}
          active={active}
          language={language}
        />
        <output data-testid="count">{count}</output>
        <button
          onClick={() => {
            setPending(false);
            setError('Connection unavailable');
          }}
        >
          Fail request
        </button>
        <button
          onClick={() => {
            setPending(false);
            setError(null);
            setLast(Date.UTC(2025, 1, 3, 4, 5));
          }}
        >
          Succeed request
        </button>
        <button onClick={() => setLast(null)}>Clear success time</button>
        <button onClick={() => setDeadline(Date.now() + 2500)}>Set deadline</button>
        <button onClick={() => setDeadline(Number.NaN)}>Set invalid deadline</button>
        <button onClick={() => setPaused((value) => !value)}>Toggle pause</button>
        <button onClick={() => setActive((value) => !value)}>Toggle active</button>
        <button onClick={() => setLanguage((value) => (value === 'en' ? 'zh' : 'en'))}>
          Toggle language
        </button>
      </main>
    </MotionProvider>
  );
}

const example = new URLSearchParams(location.search).get('example');
createRoot(document.getElementById('root')!).render(
  example ? (
    <MotionProvider>
      <div style={{ padding: 20, maxWidth: 720, background: 'var(--mp-panel)' }}>
        <Example locale={example === 'zh' ? 'zh' : 'en'} />
      </div>
    </MotionProvider>
  ) : (
    <Checks />
  ),
);
