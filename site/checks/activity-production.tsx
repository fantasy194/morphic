import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { ActivityProvider, usePageActivity } from '../../src/activity';
import { RefreshControl } from '../../src/refresh-control';
import { GooeyTabs } from '../../src/selection';
import { LoadingIndicator } from '../../src/loading';
import Example from '../examples/RefreshActivity';
import '../../src/styles.css';

document.body.style.background = 'var(--mp-bg)';
document.body.style.color = 'var(--mp-text)';

function Probe({ name }: { name: string }) {
  const active = usePageActivity();
  return <span data-testid={name}>{active ? 'active' : 'inactive'}</span>;
}

function Checks() {
  const [parent, setParent] = React.useState(true);
  const [child, setChild] = React.useState(true);
  const [explicit, setExplicit] = React.useState(true);
  const [requests, setRequests] = React.useState(0);
  return (
    <main style={{ display: 'grid', gap: 12, justifyItems: 'start', padding: 16 }}>
      <p>
        Outside: <Probe name="outside" />
      </p>
      <ActivityProvider active={parent}>
        <p>
          Parent: <Probe name="parent" />
        </p>
        <ActivityProvider active={child}>
          <p>
            Child: <Probe name="child" />
          </p>
          <RefreshControl active={explicit} onRefresh={() => setRequests((value) => value + 1)} />
        </ActivityProvider>
        <ActivityProvider active>
          <p>
            Sibling: <Probe name="sibling" />
          </p>
        </ActivityProvider>
      </ActivityProvider>
      <output data-testid="requests">{requests}</output>
      <button onClick={() => setParent((value) => !value)}>Toggle parent</button>
      <button onClick={() => setChild((value) => !value)}>Toggle child</button>
      <button onClick={() => setExplicit((value) => !value)}>Toggle explicit activity</button>
    </main>
  );
}

function RetainedTabs() {
  const [active, setActive] = React.useState(true);
  const [tab, setTab] = React.useState('one');
  const [locked, setLocked] = React.useState(true);
  return (
    <main>
      <button onClick={() => setActive((value) => !value)}>Toggle workspace</button>
      <button onClick={() => setLocked(false)}>Unlock</button>
      <ActivityProvider active={active}>
        <GooeyTabs
          label="Workspace tabs"
          keepMounted
          value={tab}
          onValueChange={(next) => {
            if (!locked) setTab(next);
          }}
          items={['one', 'two'].map((value) => ({
            label: value,
            value,
            content: (
              <>
                <input aria-label={value + ' draft'} />
                <Probe name={value} />
                <RefreshControl onRefresh={() => {}} />
              </>
            ),
          }))}
        />
      </ActivityProvider>
    </main>
  );
}

function SubscriptionChecks() {
  const [mounted, setMounted] = React.useState(true);
  return (
    <main>
      <button onClick={() => setMounted((value) => !value)}>Toggle consumers</button>
      {mounted && (
        <>
          <Probe name="first" />
          <ActivityProvider active>
            <Probe name="second" />
            <Probe name="third" />
          </ActivityProvider>
        </>
      )}
    </main>
  );
}

function ActivityIndicators() {
  const [active, setActive] = React.useState(false);
  return (
    <main>
      <button type="button" onClick={() => setActive((v) => !v)}>
        Toggle activity
      </button>
      <ActivityProvider active={active}>
        <LoadingIndicator label="Loading preview" size={18} />
        <LoadingIndicator label="Loading details" size={72} variant="liquid" />
        <LoadingIndicator label={null} />
      </ActivityProvider>
    </main>
  );
}

const params = new URLSearchParams(location.search);
const mode = params.get('mode');
const root = document.getElementById('root')!;
if (mode === 'hydrate') {
  Object.defineProperty(document, 'hidden', { configurable: true, value: true });
  root.innerHTML = '<span data-testid="hydration">active</span>';
  hydrateRoot(root, <Probe name="hydration" />, {
    onRecoverableError: (error) => {
      root.dataset.hydrationError = String(error);
    },
  });
} else if (mode === 'indicators') {
  createRoot(root).render(<ActivityIndicators />);
} else if (mode === 'tabs') {
  createRoot(root).render(<RetainedTabs />);
} else if (mode === 'subscriptions') {
  createRoot(root).render(<SubscriptionChecks />);
} else if (mode === 'example') {
  createRoot(root).render(
    <div style={{ maxWidth: 720, padding: 20 }}>
      <Example locale={params.get('locale') ?? 'en'} />
    </div>,
  );
} else {
  createRoot(root).render(<Checks />);
}
