import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { Button, IconButton, MagneticButton } from '../../src/controls';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';

function InnerLabel() {
  const [long, setLong] = React.useState(false);
  React.useEffect(() => {
    const change = () => setLong((current) => !current);
    window.addEventListener('change-inner-label', change);
    return () => window.removeEventListener('change-inner-label', change);
  }, []);
  return <span>{long ? 'Independently updated label' : 'Independent'}</span>;
}

function Checks() {
  const [saved, setSaved] = React.useState(false);
  const [savedZh, setSavedZh] = React.useState(false);
  const [fitLong, setFitLong] = React.useState(false);
  const [customLong, setCustomLong] = React.useState(false);
  const [fixedWidth, setFixedWidth] = React.useState(false);
  const [long, setLong] = React.useState(false);
  const [count, setCount] = React.useState(0);
  const [magnetic, setMagnetic] = React.useState(true);
  const [disabled, setDisabled] = React.useState(false);
  const icon = (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z" fill="currentColor" />
    </svg>
  );
  return (
    <main>
      <h1>Button motion</h1>
      <section>
        <Button data-testid="bookmark" aria-pressed={saved} onClick={() => setSaved((value) => !value)}>
          {saved ? 'Remove bookmark' : 'Bookmark'}
        </Button>
        <Button data-testid="magnetic" magnetic={magnetic} onClick={() => setCount((value) => value + 1)}>
          {icon} Star {count}
        </Button>
        <MagneticButton data-testid="legacy-magnetic">{icon} Legacy</MagneticButton>
        <IconButton data-testid="magnetic-icon" magnetic label="Magnetic icon">
          {icon}
        </IconButton>
        <Button data-testid="direct-icon" iconLabel="Direct icon">
          {icon}
        </Button>
        <Button data-testid="direct-magnetic-icon" magnetic iconLabel="Direct magnetic icon">
          {icon}
        </Button>
        <Button
          data-testid="bookmark-zh"
          aria-pressed={savedZh}
          onClick={() => setSavedZh((value) => !value)}
        >
          {savedZh ? '移除收藏' : '收藏'}
        </Button>
      </section>
      <section>
        <Button data-testid="fixed-inline" style={{ width: 200 }} onClick={() => setLong((value) => !value)}>
          {long ? 'Longer fixed label' : 'Fixed'}
        </Button>
        <Button data-testid="fixed-class" className="fixed" onClick={() => setLong((value) => !value)}>
          {long ? 'Longer fixed label' : 'Fixed'}
        </Button>
        <Button data-testid="nested-label">
          <InnerLabel />
        </Button>
        <Button
          data-testid="intrinsic-style"
          style={{ width: 'fit-content', height: 'auto' }}
          onClick={() => setFitLong((value) => !value)}
        >
          {fitLong ? 'Intrinsic width longer label' : 'Intrinsic'}
        </Button>
        <Button
          data-testid="changing-style"
          style={{ width: fixedWidth ? 180 : 'fit-content' }}
          onClick={() => setCustomLong((value) => !value)}
        >
          {customLong ? 'Changed to a long label' : 'Short'}
        </Button>
        <button type="button" onClick={() => setFixedWidth(true)}>
          Lock width
        </button>
      </section>
      <section>
        <div className="bounded">
          <Button
            data-testid="bounded"
            style={{ maxWidth: '100%' }}
            onClick={() => setLong((value) => !value)}
          >
            {long ? 'A longer button label that should wrap in a narrow space' : 'Short label'}
          </Button>
        </div>
        <Button data-testid="disabled" disabled={disabled} onClick={() => setLong((value) => !value)}>
          {long ? 'Disabled longer label' : 'Disabled short'}
        </Button>
        <button type="button" onClick={() => setDisabled((value) => !value)}>
          Toggle disabled
        </button>
      </section>
      <MotionProvider reducedMotion>
        <Button data-testid="reduced" onClick={() => setLong((value) => !value)}>
          {long ? 'Reduced longer label' : 'Reduced'}
        </Button>
      </MotionProvider>
      <output data-testid="count">{count}</output>
      <button type="button" data-testid="toggle-magnet" onClick={() => setMagnetic((value) => !value)}>
        Toggle attraction
      </button>
    </main>
  );
}

const root = document.getElementById('root')!;
const content = (
  <React.StrictMode>
    <Checks />
  </React.StrictMode>
);
if (new URLSearchParams(window.location.search).has('hydrate')) {
  root.innerHTML = renderToString(content);
  root.setAttribute('data-hydration-errors', '0');
  hydrateRoot(root, content, {
    onRecoverableError: () => root.setAttribute('data-hydration-errors', '1'),
  });
} else {
  createRoot(root).render(content);
}
