import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { MotionProvider, SegmentedControl, Switch } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

const items = [
  { value: 'one', label: 'First' },
  { value: 'disabled', label: 'Unavailable', disabled: true },
  { value: 'two', label: 'Second' },
];

function Checks() {
  const [reduced, setReduced] = React.useState(false);
  const [theme, setTheme] = React.useState('light');
  const [compact, setCompact] = React.useState(false);
  const [refusals, setRefusals] = React.useState(0);
  const [selectionRequests, setSelectionRequests] = React.useState(0);
  const [submitted, setSubmitted] = React.useState('');
  React.useEffect(() => {
    document.documentElement.dataset.mpTheme = theme;
  }, [theme]);
  return (
    <MotionProvider reducedMotion={reduced}>
      <main>
        <h1>Compact controls verification</h1>
        <div>
          <button type="button" onClick={() => setReduced(!reduced)}>
            Reduced motion {reduced ? 'on' : 'off'}
          </button>{' '}
          <button type="button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
            Toggle theme
          </button>{' '}
          <button type="button" onClick={() => setCompact(!compact)}>
            Toggle switch size
          </button>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(JSON.stringify([...new FormData(event.currentTarget)]));
          }}
        >
          <Switch label="Default switch" name="default-switch" />
          <Switch label="Compact switch" name="compact-switch" size="compact" />
          <Switch
            label="Dynamic switch"
            size={compact ? 'compact' : 'default'}
            data-testid="dynamic-switch"
            defaultChecked
          />
          <Switch
            label="Refused switch"
            size="compact"
            checked={false}
            onCheckedChange={() => setRefusals((count) => count + 1)}
          />
          <Switch label="Disabled switch" size="compact" disabled />
          <Switch label="Read-only switch" size="compact" readOnly defaultChecked />
          <Switch label="Loading switch" size="compact" loading defaultChecked />
          <SegmentedControl label="Compact selection" name="compact-choice" size="compact" items={items} />
          <SegmentedControl label="Default selection" name="default-choice" items={items} />
          <SegmentedControl label="Dynamic selection" size={compact ? 'compact' : 'default'} items={items} />
          <SegmentedControl
            label="Refused selection"
            size="compact"
            value="one"
            items={items}
            onValueChange={() => setSelectionRequests((count) => count + 1)}
          />
          <div>
            <button type="submit">Submit form</button> <button type="reset">Reset form</button>
          </div>
          <output data-testid="refusals">{refusals}</output>
          <output data-testid="selection-requests">{selectionRequests}</output>
          <output data-testid="submitted">{submitted}</output>
        </form>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
