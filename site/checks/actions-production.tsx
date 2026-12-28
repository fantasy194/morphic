import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Switch, Accordion } from '../../src/controls';
import { Dialog, MorphingPopover } from '../../src/overlays';
import { Tooltip } from '../../src/tooltip';
import { MotionProvider } from '../../src/motion';
import DialogControlledExample from '../examples/DialogControlled';
import '../../src/styles.css';
import '../../src/tooltip.css';

function Checks() {
  const [busy, setBusy] = React.useState(false);
  const [actions, setActions] = React.useState(0);
  const [checked, setChecked] = React.useState(false);
  const [pending, setPending] = React.useState<boolean | null>(null);
  const [open, setOpen] = React.useState(false);
  const [defaultReturnOpen, setDefaultReturnOpen] = React.useState(false);
  const [closed, setClosed] = React.useState(0);
  const [long, setLong] = React.useState(true);
  const [compact, setCompact] = React.useState(false);
  const openerRef = React.useRef<HTMLButtonElement>(null);
  return (
    <MotionProvider>
      <main style={{ display: 'grid', justifyItems: 'start', gap: 16, padding: 24 }}>
        <Button
          loading={busy}
          onClick={() => {
            setActions((n) => n + 1);
            setBusy(true);
          }}
        >
          Run action
        </Button>
        <button onClick={() => setBusy(false)}>Finish action</button>
        <output data-testid="actions">{actions}</output>
        <Switch
          label="Sync setting"
          checked={checked}
          loading={pending !== null}
          onCheckedChange={setPending}
        />
        <button onClick={() => setPending(null)}>Reject change</button>
        <button
          onClick={() => {
            if (pending !== null) setChecked(pending);
            setPending(null);
          }}
        >
          Accept change
        </button>
        <button ref={openerRef} onClick={() => setOpen(true)}>
          Open externally
        </button>
        <output data-testid="closed">{closed}</output>
        <div data-mp-theme="dark" style={{ '--mp-floating': '#283c50' } as React.CSSProperties}>
          <Dialog
            open={open}
            onOpenChange={setOpen}
            title="Controlled details"
            showCloseButton={false}
            dismissOnEscape={false}
            dismissOnOutsidePress={false}
            onAfterClose={() => setClosed((n) => n + 1)}
            returnFocusRef={openerRef}
          >
            <p>Only an explicit action closes this dialog.</p>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Done
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setOpen(false);
                window.setTimeout(() => setOpen(true), 50);
              }}
            >
              Reopen during exit
            </Button>
          </Dialog>
        </div>
        <button>Previous focus</button>
        <button onClick={() => setDefaultReturnOpen(true)}>Open without return ref</button>
        <Dialog title="Default return" open={defaultReturnOpen} onOpenChange={setDefaultReturnOpen}>
          <p>The previous focused element is the default return target.</p>
        </Dialog>
        <Dialog trigger="Open ordinary" title="Ordinary dialog" onAfterClose={() => setClosed((n) => n + 1)}>
          <p>Default dismissal remains available.</p>
        </Dialog>
        <Accordion
          headingLevel={2}
          items={[{ value: 'detail', title: 'Details', content: 'Extra information' }]}
        />
        <div
          data-mp-theme="dark"
          style={{ '--mp-floating': '#314159', '--mp-text': '#ffffff' } as React.CSSProperties}
        >
          <Tooltip content="Extra explanation" side="bottom" delay={0}>
            <Button aria-describedby="existing-description">Hint target</Button>
          </Tooltip>
          <span id="existing-description">Existing description</span>
        </div>
        <Tooltip content="Full overflowing text" overflowOnly delay={0}>
          <span
            tabIndex={0}
            data-testid="overflow-target"
            style={{
              display: 'block',
              width: compact ? 1000 : 80,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {long ? 'A very long label that does not fit in its available space' : 'Short'}
          </span>
        </Tooltip>
        <button onClick={() => setLong((v) => !v)}>Change label</button>
        <button onClick={() => setCompact((v) => !v)}>Change width</button>
        <MotionProvider reducedMotion>
          <Button loading>Quiet action</Button>
          <Switch label="Quiet switch" checked loading />
        </MotionProvider>
        <section aria-label="Controlled example">
          <DialogControlledExample />
        </section>
      </main>
    </MotionProvider>
  );
}

function ResizeChecks() {
  const [extra, setExtra] = React.useState(false);
  const content = (
    <div style={{ display: 'grid', gap: 10 }}>
      <Button aria-expanded={extra} onClick={() => setExtra((value) => !value)}>
        More options
      </Button>
      <span data-testid="stable-label" style={{ lineHeight: '20px' }}>
        Existing choice
      </span>
      {extra && (
        <div style={{ height: 144, display: 'grid', alignItems: 'end' }}>
          <Button>New choice</Button>
        </div>
      )}
    </div>
  );
  return (
    <main style={{ padding: 24 }}>
      <Dialog trigger="Open dialog" title="Options">
        {content}
      </Dialog>
      <MorphingPopover trigger="Open popover" title="Options">
        {content}
      </MorphingPopover>
    </main>
  );
}

function WidthChecks() {
  return (
    <main
      style={{ display: 'grid', justifyItems: 'start', gap: 16, padding: 16 }}
      dir="rtl"
      data-mp-theme="dark"
    >
      <MorphingPopover
        trigger="Project filters"
        title="Filters"
        width={348}
        minWidth={272}
        side="top"
        gap={10}
      >
        <Switch label="Available" />
      </MorphingPopover>
      <MorphingPopover trigger="Project owner" title="Owner" width="content" minWidth={168}>
        <span>Alex Lee</span>
      </MorphingPopover>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  location.search === '?resize' ? (
    <ResizeChecks />
  ) : location.search === '?width' ? (
    <WidthChecks />
  ) : (
    <Checks />
  ),
);
