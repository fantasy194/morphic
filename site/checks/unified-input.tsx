import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Input, type ValidationStatus } from '../../src/field-surfaces';
import { Icon } from '../../src/icon';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function Checks() {
  const [value, setValue] = React.useState('Ready');
  const [number, setNumber] = React.useState('3.0');
  const [defaultText, setDefaultText] = React.useState('Original');
  const [refusals, setRefusals] = React.useState(0);
  const [changes, setChanges] = React.useState(0);
  const [valueChanges, setValueChanges] = React.useState(0);
  const [actions, setActions] = React.useState(0);
  const [submits, setSubmits] = React.useState(0);
  const [actionDisabled, setActionDisabled] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [rtl, setRtl] = React.useState(false);
  const [exponent, setExponent] = React.useState(3);
  const [clearable, setClearable] = React.useState(false);
  const [status, setStatus] = React.useState<ValidationStatus | undefined>(undefined);
  const ref = React.useRef<HTMLInputElement>(null);
  return (
    <MotionProvider superellipse={exponent}>
      <main style={{ display: 'grid', gap: 16, width: 'min(480px, calc(100vw - 32px))', margin: 16 }}>
        <h1>Input verification</h1>
        <div>
          <button type="button" onClick={() => setExponent((old) => (old === 3 ? 5 : 3))}>
            Change exponent
          </button>
          <button type="button" onClick={() => setClearable((old) => !old)}>
            Toggle clearable
          </button>
          <button
            type="button"
            onClick={() =>
              setStatus((old) => (old === undefined ? 'invalid' : old === 'invalid' ? 'valid' : undefined))
            }
          >
            Change validation
          </button>
          <button type="button" onClick={() => ref.current?.focus()}>
            Focus through ref
          </button>
          <button type="button" onClick={() => setDefaultText('New default')}>
            Change default
          </button>
          <button type="button" onClick={() => setActionDisabled((old) => !old)}>
            Toggle action disabled
          </button>
          <button type="button" onClick={() => setRtl((old) => !old)}>
            Toggle direction
          </button>
        </div>
        <form
          id="native-form"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmits((count) => count + 1);
          }}
        >
          <Input
            label="Plain"
            name="plain"
            defaultValue={defaultText}
            hint="Native hint"
            loading={busy}
            aria-busy={false}
          />
          <Input
            label="Controlled"
            loading={busy}
            name="controlled"
            value={value}
            onChange={(event) => {
              setChanges((count) => count + 1);
              setValue(event.currentTarget.value);
            }}
            onValueChange={() => setValueChanges((count) => count + 1)}
            clearable
            clearLabel="Clear controlled"
          />
          <Input
            label="Refused"
            value="Protected"
            onChange={() => setRefusals((count) => count + 1)}
            clearable
            clearLabel="Clear refused"
          />
          <Input
            ref={ref}
            label="Dynamic"
            defaultValue="Example"
            clearable={clearable}
            clearLabel="Clear dynamic"
            status={status}
            statusLabel={status === 'invalid' ? 'Check format' : 'Valid format'}
            message={status ? 'Status from the host' : undefined}
            hint="A hint"
          />
          <Input
            label="Number"
            type="number"
            value={number}
            onChange={(event) => setNumber(event.currentTarget.value)}
            step="0.1"
          />
          <Input label="Read only" value="Locked" readOnly clearable clearLabel="Clear read only" />
          <Input label="Disabled" value="Locked" disabled clearable clearLabel="Clear disabled" />
          <Input
            label="Complete search"
            loading={busy}
            name="complete"
            dir={rtl ? 'rtl' : 'ltr'}
            defaultValue="Plans"
            clearable
            clearLabel="Clear complete search"
            status="valid"
            statusLabel="Format looks good"
            message="A supplied result"
            endAction={{
              label: 'Add search to favorites',
              icon: <Icon name="bookmark" />,
              disabled: actionDisabled,
              onClick: () => setActions((count) => count + 1),
            }}
            filters={{
              label: 'Open project filters',
              title: 'Project filters',
              content: (
                <label>
                  <input type="checkbox" /> Open projects
                </label>
              ),
            }}
          />
          <button type="reset">Reset native form</button>
        </form>
        <form id="external-form">
          <button type="reset">Reset external form</button>
        </form>
        <Input label="External" name="external" form="external-form" defaultValue="Outside" clearable />
        <Input
          label="Custom width"
          defaultValue="Sized"
          style={{ width: 240 }}
          loading={busy && { dots: false }}
        />
        <Input label="Custom paint" defaultValue="Visible focus" style={{ backgroundColor: '#e1f2f9' }} />
        <Input label="Attachment" type="file" clearable clearLabel="Clear attachment" />
        <div style={{ width: 78 }}>
          <Input aria-label="Compact number" type="number" defaultValue="3" />
        </div>
        <form onReset={(event) => event.preventDefault()}>
          <Input label="Canceled" defaultValue="Keep me" clearable />
          <button type="reset">Cancel reset</button>
        </form>
        <output data-testid="changes">{changes}</output>
        <output data-testid="value-changes">{valueChanges}</output>
        <output data-testid="refusals">{refusals}</output>
        <output data-testid="actions">{actions}</output>
        <output data-testid="submits">{submits}</output>
        <button type="button" onClick={() => setBusy((old) => !old)}>
          Toggle busy
        </button>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
