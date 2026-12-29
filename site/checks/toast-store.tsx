import { useState } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { createToastStore, ToastViewport, useToastItems } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

const primary = createToastStore({ limit: 2 });
const secondary = createToastStore();
const hydrated = createToastStore();
hydrated.push({ title: 'Client-only notice' });

type Harness = {
  pushPrimary: (title: string, duration?: number) => string;
  pushSecondary: (title: string) => string;
  dismissPrimary: (id?: string) => void;
};
// These methods intentionally run outside the component tree.
(window as unknown as Window & { toastStoreHarness: Harness }).toastStoreHarness = {
  pushPrimary: (title, duration) => primary.push({ title, duration }),
  pushSecondary: (title) => secondary.push({ title }),
  dismissPrimary: primary.dismiss,
};

function HydratedCount() {
  return <output data-testid="hydrated-count">{useToastItems(hydrated).length}</output>;
}

function Fixture() {
  const primaryItems = useToastItems(primary);
  const secondaryItems = useToastItems(secondary);
  const [observeSecondary, setObserveSecondary] = useState(false);
  const observed = useToastItems(observeSecondary ? secondary : primary);
  const [undoCount, setUndoCount] = useState(0);
  const [events, setEvents] = useState('');
  return (
    <main data-mp-theme="dark" data-mp-palette="teal">
      <h1>Toast store</h1>
      <button
        type="button"
        onClick={() =>
          primary.push({
            title: 'Undo item',
            action: {
              label: 'Undo',
              dismissOnAction: true,
              onClick: () => setUndoCount((count) => count + 1),
            },
          })
        }
      >
        Add undo
      </button>
      <button type="button" onClick={() => setObserveSecondary((value) => !value)}>
        Switch observed store
      </button>
      <output data-testid="undo-count">{undoCount}</output>
      <output data-testid="primary-count">{primaryItems.length}</output>
      <output data-testid="secondary-count">{secondaryItems.length}</output>
      <output data-testid="observed-count">{observed.length}</output>
      <output data-testid="events">{events}</output>
      <ToastViewport
        items={primaryItems}
        label="Primary notifications"
        onDismiss={(id, reason) => {
          setEvents((current) => `${current}${current ? ',' : ''}${reason}`);
          primary.dismiss(id);
        }}
      />
      <ToastViewport
        items={secondaryItems}
        label="Secondary notifications"
        placement="bottom-start"
        onDismiss={secondary.dismiss}
      />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Fixture />);
hydrateRoot(document.getElementById('ssr')!, <HydratedCount />);
