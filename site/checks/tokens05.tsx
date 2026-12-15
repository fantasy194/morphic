import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { LiquidTokens } from '../../src/liquid-tokens';
import { MagneticStepper } from '../../src/magnetic-stepper';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function Checks() {
  const [rejects, setRejects] = React.useState(0);
  const [stepRequests, setStepRequests] = React.useState(0);
  const [corner, setCorner] = React.useState(3);
  const [reduced, setReduced] = React.useState(false);
  const [theme, setTheme] = React.useState('light');
  const [summary, setSummary] = React.useState('');
  const [cancelReset, setCancelReset] = React.useState(false);
  React.useEffect(() => {
    document.documentElement.dataset.mpTheme = theme;
  }, [theme]);
  return (
    <MotionProvider reducedMotion={reduced} superellipse={corner}>
      <main>
        <h1>Input checks</h1>
        <div>
          <label>
            Corner exponent{' '}
            <input
              type="range"
              min="2"
              max="5"
              value={corner}
              onChange={(event) => setCorner(Number(event.currentTarget.value))}
            />
          </label>
          <button type="button" onClick={() => setReduced(!reduced)}>
            Reduced motion {reduced ? 'on' : 'off'}
          </button>
          <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            Toggle theme
          </button>
          <button type="button" onClick={() => setCancelReset(!cancelReset)}>
            Cancel reset {cancelReset ? 'on' : 'off'}
          </button>
        </div>
        <section className="stage" aria-label="Form fixture">
          <form
            id="fixture"
            onReset={(event) => {
              if (cancelReset) event.preventDefault();
            }}
            onSubmit={(event) => {
              event.preventDefault();
              setSummary(JSON.stringify([...new FormData(event.currentTarget)]));
            }}
          >
            <LiquidTokens
              label="Task labels"
              name="tag"
              defaultValue={['Design', 'Web']}
              required
              options={['Design', 'Web', 'Docs', 'Research', 'Mobile']}
              hint="Enter to add a label"
            />
            <MagneticStepper
              label="Estimate"
              name="estimate"
              defaultValue={8}
              min={0}
              max={12}
              step={0.5}
              unit="h"
              decreaseLabel="Decrease estimate"
              increaseLabel="Increase estimate"
            />
            <div>
              <button type="submit">Submit</button> <button type="reset">Reset</button>
            </div>
            <output data-testid="submitted">{summary}</output>
          </form>
        </section>
        <section className="stage" aria-label="Controlled fixture">
          <LiquidTokens
            label="Rejected labels"
            value={['Fixed']}
            onValueChange={() => setRejects((n) => n + 1)}
          />
          <output data-testid="token-requests">{rejects}</output>
          <MagneticStepper
            label="Rejected estimate"
            value={4}
            onValueChange={() => setStepRequests((n) => n + 1)}
            min={0}
            max={10}
          />
          <output data-testid="step-requests">{stepRequests}</output>
        </section>
        <section className="stage" aria-label="Slow material fixture">
          <MotionProvider stiffness={12} radius={2}>
            <LiquidTokens label="Slow labels" defaultValue={['One']} />
          </MotionProvider>
        </section>
        <section className="stage" aria-label="Disabled fixture">
          <LiquidTokens label="Disabled labels" defaultValue={['Read']} disabled />
          <LiquidTokens label="Read-only labels" defaultValue={['Keep']} readOnly />
          <MagneticStepper label="Disabled estimate" defaultValue={2} disabled />
          <MagneticStepper label="Read-only estimate" defaultValue={2} readOnly />
        </section>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
