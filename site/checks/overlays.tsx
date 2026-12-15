import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Dialog, LiquidMenu, MorphingPopover, MotionProvider, Select } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function OverlayChecks() {
  const [selection, setSelection] = React.useState('none');
  const [popoverOpen, setPopoverOpen] = React.useState(false);
  const [rejected, setRejected] = React.useState(0);
  const [theme, setTheme] = React.useState('light');
  const [reduced, setReduced] = React.useState(false);
  const [formResult, setFormResult] = React.useState('');
  return (
    <MotionProvider
      reducedMotion={reduced}
      superellipse={Number(new URLSearchParams(location.search).get('superellipse')) || undefined}
    >
      <main>
        <h1>Overlay verification</h1>
        <label>
          Outside target <input />
        </label>
        <section className="menu-space">
          <h2>Quick actions</h2>
          <LiquidMenu
            label="Quick actions"
            items={[
              { value: 'note', label: 'Note' },
              { value: 'image', label: 'Image' },
              { value: 'link', label: 'Link' },
              { value: 'disabled', label: 'Unavailable', disabled: true },
            ]}
            onSelect={setSelection}
          />
          <output data-testid="selection">{selection}</output>
        </section>
        <section>
          <h2>More actions</h2>
          <LiquidMenu
            label="More actions"
            items={Array.from({ length: 5 }, (_, index) => ({
              value: String(index + 1),
              label: `Action ${index + 1}`,
            }))}
            onSelect={setSelection}
          />
        </section>
        <section>
          <h2>Unblurred actions</h2>
          <MotionProvider stiffness={90} damping={0.8} fusionBlur={0}>
            <LiquidMenu
              label="Unblurred actions"
              items={[
                { value: 'one', label: 'First' },
                { value: 'two', label: 'Second' },
              ]}
              onSelect={setSelection}
            />
            <MorphingPopover trigger="Unblurred panel" title="Quiet panel">
              No soft layer
            </MorphingPopover>
          </MotionProvider>
        </section>
        <section>
          <h2>Soft narrow actions</h2>
          <MotionProvider radius={100} fusionBlur={10}>
            <LiquidMenu
              label="Soft narrow actions"
              items={[
                { value: 'a', label: 'Alpha' },
                { value: 'b', label: 'Beta' },
              ]}
              onSelect={setSelection}
            />
          </MotionProvider>
        </section>
        <section>
          <h2>Popover</h2>
          <MorphingPopover
            trigger="More filters"
            title="Filters"
            open={popoverOpen}
            onOpenChange={setPopoverOpen}
          >
            <label>
              <input type="checkbox" /> Active only
            </label>
          </MorphingPopover>
          <MorphingPopover
            trigger="Rejected popover"
            title="Rejected"
            open={false}
            onOpenChange={() => setRejected((count) => count + 1)}
          >
            Unavailable content
          </MorphingPopover>
          <MorphingPopover trigger="Long filters" title="All filters">
            <div className="long-content">
              {Array.from({ length: 10 }, (_, index) => (
                <label key={index}>
                  <input type="checkbox" /> Filter {index + 1}
                </label>
              ))}
              <button type="button">Last action</button>
            </div>
          </MorphingPopover>
          <output data-testid="rejected">{rejected}</output>
        </section>
        <section>
          <h2>Dialog</h2>
          <Dialog trigger="Open settings" title="Settings" description="Choose settings.">
            <label>
              Project name <input />
            </label>
            <button type="button">Save</button>
          </Dialog>
        </section>
        <form
          aria-label="Preferences"
          onSubmit={(event) => {
            event.preventDefault();
            setFormResult(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())));
          }}
        >
          <h2>Select</h2>
          <Select
            label="Theme"
            name="theme"
            value={theme}
            defaultValue="light"
            onValueChange={setTheme}
            items={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'system', label: 'System', disabled: true },
            ]}
          />
          <Select
            label="Plan"
            name="plan"
            defaultValue="standard"
            items={[
              { value: 'standard', label: 'Standard' },
              { value: 'compact', label: 'Compact' },
            ]}
          />
          <button type="submit">Submit preferences</button>
          <button type="reset">Reset preferences</button>
          <output data-testid="form-result">{formResult}</output>
        </form>
        <form aria-label="Canceled reset" onReset={(event) => event.preventDefault()}>
          <Select
            label="Region"
            name="region"
            defaultValue="north"
            items={[
              { value: 'north', label: 'North' },
              { value: 'south', label: 'South' },
            ]}
          />
          <button type="reset">Cancel reset</button>
        </form>
        <form id="external-select-form" aria-label="External Select form">
          <button type="reset">Reset external</button>
        </form>
        <Select
          label="External plan"
          name="external-plan"
          form="external-select-form"
          defaultValue="one"
          items={[
            { value: 'one', label: 'First' },
            { value: 'two', label: 'Second' },
          ]}
        />
        <button type="button" onClick={() => setReduced((value) => !value)}>
          {reduced ? 'Use full motion' : 'Use reduced motion'}
        </button>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<OverlayChecks />);
