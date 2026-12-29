import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import {
  Button,
  Calendar,
  Dialog,
  Input,
  Menu,
  MorphicProvider,
  MorphingPopover,
  Select,
  ToastViewport,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

const options = [
  { value: 'first', label: 'First' },
  { value: 'second', label: 'Second' },
];

function PortalFixture() {
  const [showDelayedToast, setShowDelayedToast] = useState(false);
  return (
    <div id="portal-row">
      <div id="portal-container">
        <MorphicProvider id="portal-scope" dir="rtl" palette="teal">
          <Select label="Scoped choice" defaultValue="first" items={options} />
          <div id="portal-controls">
            <Menu label="Scoped quick menu" items={options} />
            <Menu
              label="Scoped list menu"
              items={Array.from({ length: 5 }, (_, index) => ({ value: `${index}`, label: `Item ${index}` }))}
            />
            <Menu label="Scoped context menu" contextual items={options} />
            <Dialog trigger="Open scoped dialog" title="Scoped dialog">
              <span>Dialog content</span>
            </Dialog>
            <MorphingPopover trigger="Open scoped popover" title="Scoped popover" align="start">
              <span>Popover content</span>
            </MorphingPopover>
            <Calendar label="Scoped date" defaultValue="2026-12-29" />
            <button type="button" onClick={() => setShowDelayedToast((show) => !show)}>
              {showDelayedToast ? 'Hide delayed toast' : 'Show delayed toast'}
            </button>
          </div>
          <Input
            type="search"
            label="Explicit direction search"
            dir="ltr"
            filters={{ label: 'Explicit direction filters', title: 'Filters', content: <span>Filters</span> }}
          />
          <ToastViewport
            label="Inherited toast"
            placement="bottom-end"
            items={[{ id: 'inherited', title: 'Inherited direction' }]}
            onDismiss={() => {}}
          />
          <ToastViewport
            label="Explicit toast"
            placement="bottom-start"
            dir="ltr"
            items={[{ id: 'explicit', title: 'Explicit direction' }]}
            onDismiss={() => {}}
          />
          <ToastViewport
            label="Delayed toast"
            items={showDelayedToast ? [{ id: 'delayed', title: 'Later notification' }] : []}
            onDismiss={() => setShowDelayedToast(false)}
          />
          <ToastViewport
            label="Disabled toast"
            container={null}
            items={[{ id: 'disabled', title: 'Not rendered' }]}
            onDismiss={() => {}}
          />
        </MorphicProvider>
      </div>
      <div id="portal-sibling" />
    </div>
  );
}

const original = (
  <MorphicProvider palette="shadcn" density="compact" mode="system" id="scope">
    <Button className="wide-control">Host theme</Button>
    <Select label="Choose a project" defaultValue="first" items={options} />
    <MorphicProvider palette="cyan" mode="light" id="inner">
      <Button>Local theme</Button>
    </MorphicProvider>
  </MorphicProvider>
);

createRoot(document.getElementById('root')!).render(
  new URLSearchParams(location.search).has('portal-regression') ? <PortalFixture /> : original,
);
