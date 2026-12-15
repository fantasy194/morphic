import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Slider } from '../../src/slider';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function Checks() {
  const [accepted, setAccepted] = React.useState(20);
  const [rejected, setRejected] = React.useState(0);
  const [reduce, setReduce] = React.useState(false);
  const [disabled, setDisabled] = React.useState(false);
  const [cancelReset, setCancelReset] = React.useState(false);
  const [submission, setSubmission] = React.useState('');
  const [theme, setTheme] = React.useState('light');
  React.useEffect(() => {
    document.documentElement.dataset.mpTheme = theme;
  }, [theme]);
  return (
    <MotionProvider reducedMotion={reduce}>
      <main>
        <h1>Slider checks</h1>
        <div>
          <button type="button" onClick={() => setReduce(!reduce)}>
            Reduced motion {reduce ? 'on' : 'off'}
          </button>
          <button type="button" onClick={() => setDisabled(!disabled)}>
            Disabled {disabled ? 'on' : 'off'}
          </button>
          <button type="button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>
            Toggle theme
          </button>
          <button type="button" onClick={() => setCancelReset(!cancelReset)}>
            Cancel reset {cancelReset ? 'on' : 'off'}
          </button>
        </div>
        <section className="stage" aria-label="Interactive">
          <Slider
            label="Attraction"
            value={accepted}
            min={0}
            max={100}
            step={5}
            suffix="%"
            onValueChange={setAccepted}
            disabled={disabled}
          />
          <output data-testid="accepted">{accepted}</output>
          <Slider
            label="Rejected"
            value={30}
            min={0}
            max={100}
            step={5}
            onValueChange={() => setRejected((n) => n + 1)}
          />
          <output data-testid="rejected">{rejected}</output>
          <Slider label="Damping" min={0.25} max={1.2} step={0.01} defaultValue={0.76} />
          <Slider label="Private readout" min={0} max={10} defaultValue={5} showValue={false} />
        </section>
        <section className="stage" aria-label="Native form">
          <form
            id="slider-form"
            onReset={(event) => {
              if (cancelReset) event.preventDefault();
            }}
            onSubmit={(event) => {
              event.preventDefault();
              setSubmission(JSON.stringify([...new FormData(event.currentTarget)]));
            }}
          >
            <Slider
              label="Distance"
              name="distance"
              min={0}
              max={100}
              step={10}
              defaultValue={30}
              suffix="px"
            />
            <Slider label="Uneven steps" name="uneven" min={0} max={10} step={3} defaultValue={7} />
            <div>
              <button type="submit">Submit</button> <button type="reset">Reset</button>
            </div>
            <output data-testid="submission">{submission}</output>
          </form>
        </section>
        <section className="stage" aria-label="Linked form">
          <Slider label="External value" name="external" min={0} max={10} defaultValue={4} form="outside" />
          <form
            id="outside"
            onSubmit={(event) => {
              event.preventDefault();
              setSubmission(JSON.stringify([...new FormData(event.currentTarget)]));
            }}
          >
            <button type="submit">Submit outside</button> <button type="reset">Reset outside</button>
          </form>
        </section>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
