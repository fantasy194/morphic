import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { MotionProvider } from '../../src/motion';
import { CodeBlock, CopyButton } from '../../src/code-block';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

type ClipboardHarness = {
  mode: 'success' | 'failure' | 'pending';
  history: string[];
  pending: Array<{ resolve: () => void; reject: () => void }>;
};
declare global {
  interface Window {
    codeClipboard: ClipboardHarness;
    codeInjected?: boolean;
  }
}

const params = new URLSearchParams(window.location.search);
window.codeClipboard = { mode: 'success', history: [], pending: [] };
if (!params.has('real')) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: (text: string) => {
        const state = window.codeClipboard;
        state.history.push(text);
        if (state.mode === 'failure') return Promise.reject(new Error('denied'));
        if (state.mode === 'pending') {
          return new Promise<void>((resolve, reject) => {
            state.pending.push({ resolve, reject });
          });
        }
        return Promise.resolve();
      },
    },
  });
}

const sample = `const task = 'Review the launch plan';
// A harmless sample, never a live element.
const label = '<img src=x onerror="window.codeInjected=true">';
const longLine = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdefghijklmnopqrstuvwxyz';`;
const nextSample = "const task = 'Draft the release notes';";
const terminal = 'npm install @fantasy194/morphic\nnpm run dev';

function Checks() {
  const [code, setCode] = React.useState(sample);
  const [text, setText] = React.useState('https://example.org/task/42');
  const [visible, setVisible] = React.useState(true);
  const [zh, setZh] = React.useState(false);
  const [exponent, setExponent] = React.useState(3);
  const [reduced, setReduced] = React.useState(false);
  return (
    <MotionProvider superellipse={exponent} reducedMotion={reduced}>
      <main style={{ padding: 16, maxWidth: 640 }}>
        <h1>Code controls</h1>
        <section aria-label="Source code">
          <CodeBlock code={code} label="TSX" language={zh ? 'zh' : 'en'} />
        </section>
        <section aria-label="Terminal" style={{ marginBlock: 16 }}>
          <CodeBlock code={terminal} label="Terminal" language={zh ? 'zh' : 'en'} />
        </section>
        <section aria-label="Standalone copy">
          {visible && (
            <CopyButton text={text} language={zh ? 'zh' : 'en'}>
              {zh ? '复制链接' : 'Copy task link'}
            </CopyButton>
          )}
        </section>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 20 }}>
          <button type="button" onClick={() => setCode(nextSample)}>
            Change source
          </button>
          <button type="button" onClick={() => setText('https://example.org/task/99')}>
            Change text
          </button>
          <button type="button" onClick={() => setVisible((current) => !current)}>
            Toggle copy
          </button>
          <button type="button" onClick={() => setZh((current) => !current)}>
            Toggle language
          </button>
          <button type="button" onClick={() => setExponent(5)}>
            Exponent 5
          </button>
          <button type="button" onClick={() => setReduced((current) => !current)}>
            Toggle reduced motion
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
      </main>
    </MotionProvider>
  );
}

const root = document.getElementById('root')!;
const checks = <Checks />;
if (params.has('hydrate')) {
  root.innerHTML = renderToString(checks);
  root.setAttribute('data-hydration-errors', '0');
  hydrateRoot(root, checks, { onRecoverableError: () => root.setAttribute('data-hydration-errors', '1') });
} else {
  createRoot(root).render(checks);
}
