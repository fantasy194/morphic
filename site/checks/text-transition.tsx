import { StrictMode, useEffect, useState } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { Badge } from '../../src/badge';
import { Button } from '../../src/controls';
import { MotionProvider } from '../../src/motion';
import { TextTransition } from '../../src/text-transition';
import '@fantasy194/morphic/styles.css';

function Fixture() {
  useEffect(() => {
    document.getElementById('root')!.dataset.ready = 'true';
  }, []);
  const [long, setLong] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [sequence, setSequence] = useState(-1);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [count, setCount] = useState(98);
  const label = sequence >= 0 ? `State ${sequence}` : empty ? '' : long ? 'Ready for review' : 'Ready';
  return (
    <main data-mp-theme={theme} data-mp-palette="teal">
      <h1>Text transition verification</h1>
      <section aria-label="Controls">
        <button
          type="button"
          onClick={() => {
            setSequence(-1);
            setEmpty(false);
            setLong(true);
          }}
        >
          Long value
        </button>
        <button
          type="button"
          onClick={() => {
            setSequence(-1);
            setEmpty(false);
            setLong(false);
          }}
        >
          Short value
        </button>
        <button
          type="button"
          onClick={() => {
            setSequence(-1);
            setEmpty(true);
          }}
        >
          Empty value
        </button>
        <button type="button" onClick={() => setSequence((value) => value + 1)}>
          Next distinct value
        </button>
        <button type="button" onClick={() => setCount((value) => value + 1)}>
          Add count
        </button>
        <button type="button" onClick={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}>
          Toggle theme
        </button>
      </section>
      <section aria-label="Intrinsic text">
        <span className="sample" data-testid="container">
          <TextTransition data-testid="text">{label}</TextTransition>
        </span>
        <span className="sample multiline">
          <TextTransition data-testid="multiline">
            {long ? 'Ready for review\nby the team' : 'Ready'}
          </TextTransition>
        </span>
        <MotionProvider reducedMotion>
          <TextTransition data-testid="reduced">{label}</TextTransition>
        </MotionProvider>
      </section>
      <section aria-label="Integrated text">
        <Button data-testid="sized-button">
          <TextTransition>{label}</TextTransition>
        </Button>
        <Button data-testid="automatic-button">{label}</Button>
        <button type="button" data-testid="badge-action">
          <Badge tone="accent" count={count}>
            {label}
          </Badge>
        </button>
        <Badge data-testid="dot" dot>
          Explicit dot
        </Badge>
        <Badge data-testid="zh-status" lang="zh-CN">
          {long ? '等待检查' : '已就绪'}
        </Badge>
      </section>
    </main>
  );
}

const root = document.getElementById('root')!;
const tree = (
  <StrictMode>
    <Fixture />
  </StrictMode>
);
if (new URLSearchParams(location.search).has('hydrate')) {
  root.innerHTML = renderToString(tree);
  hydrateRoot(root, tree, {
    onRecoverableError: (error) => {
      console.error(error);
      root.dataset.hydrationError = 'true';
    },
  });
} else {
  createRoot(root).render(tree);
}
