import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Checkbox } from '../../src/controls';
import { MorphicCheckbox } from '../../src/table-selection';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function Example() {
  const [group, setGroup] = React.useState<boolean | 'mixed'>('mixed');
  const [denied, setDenied] = React.useState(0);
  const [controlled, setControlled] = React.useState(false);
  const [nativeControlled, setNativeControlled] = React.useState(false);
  const [compact, setCompact] = React.useState(false);
  const span = React.useRef<HTMLSpanElement>(null);
  const hidden = React.useRef<HTMLInputElement>(null);
  const native = React.useRef<HTMLInputElement>(null);
  return (
    <MotionProvider>
      <main style={{ background: 'var(--mp-bg)', color: 'var(--mp-text)', fontFamily: 'var(--mp-font)' }}>
        <h1>Checkbox examples</h1>
        <form id="checkbox-form">
          <Checkbox label="Receive news" name="news" defaultChecked />
          <Checkbox size="compact" label="Select row" name="row" value="r1" />
          <Checkbox
            size="compact"
            label="Select every row"
            checked={group}
            onCheckedChange={(next) => setGroup(next)}
          />
          <Checkbox
            label="Denied selection"
            checked={false}
            onCheckedChange={() => setDenied((value) => value + 1)}
          />
          <Checkbox
            label="Controlled row"
            name="controlled"
            size="compact"
            checked={controlled}
            onCheckedChange={setControlled}
          />
          <Checkbox label="Disabled row" size="compact" disabled />
          <Checkbox label="Required choice" size="compact" required />
          <Checkbox label="Hidden label" size="compact" hideLabel />
          <Checkbox label="Switchable size" size={compact ? 'compact' : 'default'} />
          <Checkbox label="Ref control" ref={span} inputRef={hidden} />
          <MorphicCheckbox label="Native ref" ref={native} checked={false} onCheckedChange={() => {}} />
          <button type="reset">Reset</button>
          <output data-testid="denied">{denied}</output>
        </form>
        <form id="linked-checkbox-form">
          <button type="reset">Reset linked form</button>
        </form>
        <Checkbox
          label="Linked checkbox"
          name="external"
          form="linked-checkbox-form"
          size="compact"
          defaultChecked
        />
        <MorphicCheckbox
          label="Linked native checkbox"
          name="native"
          form="linked-checkbox-form"
          checked={nativeControlled}
          onCheckedChange={setNativeControlled}
        />
        <MorphicCheckbox
          label="Read-only native checkbox"
          checked="mixed"
          readOnly
          onCheckedChange={() => setDenied((value) => value + 100)}
        />
        <form onReset={(event) => event.preventDefault()}>
          <Checkbox label="Canceled reset checkbox" />
          <button type="reset">Cancel checkbox reset</button>
        </form>
        <button type="button" onClick={() => span.current?.focus()}>
          Focus span ref
        </button>
        <button type="button" onClick={() => native.current?.focus()}>
          Focus native ref
        </button>
        <button type="button" onClick={() => setCompact((value) => !value)}>
          Toggle size
        </button>
        <button
          type="button"
          onClick={() =>
            document.body.setAttribute('data-hidden-input', hidden.current?.tagName ?? 'missing')
          }
        >
          Inspect input ref
        </button>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Example />
  </React.StrictMode>,
);
