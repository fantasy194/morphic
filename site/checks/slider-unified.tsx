import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Slider } from '../../src/slider';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function Checks() {
  const [magnetic, setMagnetic] = React.useState(false);
  const [events, setEvents] = React.useState<string[]>([]);
  const [nativeEvents, setNativeEvents] = React.useState<string[]>([]);
  const [cancelReset, setCancelReset] = React.useState(false);
  const [disabled, setDisabled] = React.useState(false);
  const [rtl, setRtl] = React.useState(false);
  const [submitted, setSubmitted] = React.useState('');
  const input = React.useRef<HTMLInputElement>(null);
  const [lockedChanges, setLockedChanges] = React.useState(0);
  return (
    <MotionProvider>
      <main>
        <h1>Shared slider checks</h1>
        <div>
          <button type="button" onClick={() => setMagnetic(!magnetic)}>
            Magnetic {magnetic ? 'on' : 'off'}
          </button>
          <button
            type="button"
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => setMagnetic(!magnetic)}
          >
            Change without moving focus
          </button>
          <button type="button" onClick={() => input.current?.focus()}>
            Focus by ref
          </button>
          <button type="button" onClick={() => setCancelReset(!cancelReset)}>
            Cancel reset {cancelReset ? 'on' : 'off'}
          </button>
          <button type="button" onClick={() => setDisabled(!disabled)}>
            Disabled {disabled ? 'on' : 'off'}
          </button>
          <button type="button" onClick={() => setRtl(!rtl)}>
            Direction {rtl ? 'rtl' : 'ltr'}
          </button>
        </div>
        <section aria-label="Shared value" className="stage">
          <Slider
            ref={input}
            id="shared-range"
            data-testid="shared-native"
            aria-describedby="range-help"
            aria-invalid="true"
            title="Priority range"
            label="Priority"
            name="priority"
            min={0}
            max={10}
            step={3}
            defaultValue={7}
            magneticStop={magnetic}
            dir={rtl ? 'rtl' : 'ltr'}
            disabled={disabled}
            form="shared-form"
            onValueChange={(value) => setEvents((previous) => [...previous, `change:${value}`])}
            onValueCommitted={(value) => setEvents((previous) => [...previous, `commit:${value}`])}
            onKeyDown={(event) => {
              if (event.key === 'PageDown') event.preventDefault();
            }}
            onKeyUp={(event) => {
              const next = `key:${event.currentTarget.id}:${event.target === event.currentTarget}`;
              setNativeEvents((previous) => [...previous, next]);
            }}
            onPointerDown={(event) => {
              const next = `down:${event.currentTarget.id}:${event.target === event.currentTarget}`;
              setNativeEvents((previous) => [...previous, next]);
              if (event.shiftKey) event.preventDefault();
            }}
            onPointerUp={(event) => {
              const next = `up:${event.currentTarget.id}:${event.target === event.currentTarget}`;
              setNativeEvents((previous) => [...previous, next]);
            }}
          />
          <p id="range-help">Pick a valid priority step.</p>
          <output data-testid="events">{events.join(',')}</output>
          <output data-testid="native-events">{nativeEvents.join(',')}</output>
          <button type="button" onClick={() => setEvents([])}>
            Clear events
          </button>
          <button type="button" onClick={() => setNativeEvents([])}>
            Clear native events
          </button>
          <form
            id="shared-form"
            onReset={(event) => {
              if (cancelReset) event.preventDefault();
            }}
            onSubmit={(event) => {
              event.preventDefault();
              setSubmitted(JSON.stringify([...new FormData(event.currentTarget)]));
            }}
          >
            <button type="submit">Submit</button>
            <button type="reset">Reset</button>
          </form>
          <output data-testid="submitted">{submitted}</output>
        </section>
        <section aria-label="Controlled refusal" className="stage">
          <Slider
            label="Locked"
            value={3}
            min={0}
            max={12}
            step={3}
            magneticStop={magnetic}
            onValueChange={() => setLockedChanges((previous) => previous + 1)}
          />
          <output data-testid="locked-changes">{lockedChanges}</output>
        </section>
        <section aria-label="Inherited direction" className="stage" data-testid="inherited-direction">
          <Slider
            label="Inherited"
            min={0}
            max={12}
            step={3}
            defaultValue={9}
            magneticStop
            maxActionLabel="Set inherited range to its upper bound"
            maxIcon={
              <svg viewBox="0 0 24 24" data-testid="custom-max-icon">
                <path d="M4 12h16M16 8l4 4-4 4" fill="none" stroke="currentColor" />
              </svg>
            }
          />
        </section>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
