import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Link, Navigation } from '../../src/navigation';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

const items = [
  { value: 'overview', href: '#overview', label: 'Overview' },
  { value: 'activity', href: '#activity', label: 'Activity and updates' },
  { value: 'settings', href: '#settings', label: 'Settings' },
];

function Checks() {
  const [current, setCurrent] = React.useState('overview');
  const [vertical, setVertical] = React.useState('overview');
  const [rtl, setRtl] = React.useState('overview');
  const [reduced, setReduced] = React.useState('overview');
  const [clicks, setClicks] = React.useState(0);
  const [events, setEvents] = React.useState<string[]>([]);
  const link = React.useRef<HTMLAnchorElement>(null);
  return (
    <main style={{ boxSizing: 'border-box', width: 'min(100%, 500px)', padding: 12 }}>
      <h1>Navigation checks</h1>
      <section data-testid="horizontal">
        <h2>Horizontal</h2>
        <MotionProvider stiffness={35} damping={0.9}>
          <Navigation
            label="Project"
            items={items}
            value={current}
            onNavigate={(next, event) => {
              event.preventDefault();
              setCurrent(next);
            }}
          />
        </MotionProvider>
        <output data-testid="current">{current}</output>
      </section>
      <section data-testid="vertical">
        <h2>Vertical</h2>
        <MotionProvider stiffness={35} damping={0.9} superellipse={4}>
          <Navigation
            label="Sections"
            orientation="vertical"
            items={items}
            value={vertical}
            onNavigate={(next, event) => {
              event.preventDefault();
              setVertical(next);
            }}
          />
        </MotionProvider>
      </section>
      <section data-testid="rtl">
        <h2>Right to left</h2>
        <Navigation
          label="RTL project"
          dir="rtl"
          items={items}
          value={rtl}
          onNavigate={(next, event) => {
            event.preventDefault();
            setRtl(next);
          }}
        />
      </section>
      <section data-testid="reduced">
        <h2>Reduced motion</h2>
        <MotionProvider reducedMotion>
          <Navigation
            label="Reduced project"
            items={items}
            value={reduced}
            onNavigate={(next, event) => {
              event.preventDefault();
              setReduced(next);
            }}
          />
        </MotionProvider>
      </section>
      <section data-testid="refused">
        <h2>Controlled refusal</h2>
        <Navigation
          label="Refused project"
          items={items}
          value="overview"
          onNavigate={(_next, event) => {
            event.preventDefault();
            setClicks((count) => count + 1);
          }}
        />
      </section>
      <section data-testid="links">
        <h2>Links</h2>
        <Link
          href="#native-target"
          ref={link}
          data-testid="native-link"
          aria-label="Native destination"
          target="_self"
          className="custom-link"
          onClickCapture={() => setEvents((previous) => [...previous, 'capture'])}
          onClick={() => setClicks((count) => count + 1)}
          onKeyDownCapture={() => setEvents((previous) => [...previous, 'keydown'])}
        >
          Native destination
        </Link>{' '}
        <Link href="#native-target" variant="plain" data-testid="plain-link">
          Plain link
        </Link>{' '}
        <Link href="#native-target" tabIndex={0} data-testid="keyboard-link">
          Keyboard destination
        </Link>
        <button type="button" onClick={() => link.current?.focus()}>
          Focus native link
        </button>
        <output data-testid="link-clicks">{clicks}</output>
        <output data-testid="link-events">{JSON.stringify(events)}</output>
        <p id="native-target">Native target</p>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Checks />
  </React.StrictMode>,
);
