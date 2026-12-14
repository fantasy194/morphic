import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionProvider } from '../../src/motion.js';
import { SourceToast, type SourceToastChangeReason } from '../../src/source-toast.js';
import '../../src/tokens.css';
import '../../src/source-toast.css';

function Verification() {
  const [open, setOpen] = useState(false);
  const [sequence, setSequence] = useState(0);
  const [events, setEvents] = useState('');
  const [reduced, setReduced] = useState(false);
  const [blur, setBlur] = useState(4);
  const [stageWidth, setStageWidth] = useState(360);
  const [rejected, setRejected] = useState(0);
  const [timed, setTimed] = useState(false);
  const [timedSequence, setTimedSequence] = useState(0);
  const [timedTitle, setTimedTitle] = useState(0);
  const [timedDetail, setTimedDetail] = useState(0);
  const [timedReason, setTimedReason] = useState('');
  const [behind, setBehind] = useState(0);
  const [unkeyedTitle, setUnkeyedTitle] = useState(0);
  const [unkeyedDetail, setUnkeyedDetail] = useState(0);
  const onChange = (next: boolean, reason: SourceToastChangeReason) => {
    setEvents(`${next}:${reason}`);
    setOpen(next);
  };
  return (
    <MotionProvider reducedMotion={reduced} fusionBlur={blur}>
      <h1>Notification verification</h1>
      <div>
        <button type="button" onClick={() => setReduced((value) => !value)}>
          {reduced ? 'Use normal motion' : 'Use reduced motion'}
        </button>
        <button
          type="button"
          onClick={() => {
            const html = document.documentElement;
            html.dataset.mpTheme = html.dataset.mpTheme === 'dark' ? 'light' : 'dark';
          }}
        >
          Toggle theme
        </button>
        <button type="button" onClick={() => setBlur((value) => (value ? 0 : 4))}>
          Toggle blur
        </button>
        <label>
          Width{' '}
          <input
            type="range"
            min="260"
            max="430"
            value={stageWidth}
            onChange={(event) => setStageWidth(Number(event.target.value))}
          />
        </label>
      </div>
      <section aria-label="Manual notification">
        <h2>Manual notification</h2>
        <div className="stage" style={{ width: `min(100%, ${stageWidth}px)` }}>
          <SourceToast
            title="Scheduled reminder"
            description="Stand-up starts at 10:30"
            sourceLabel="Manual source"
            dismissLabel="Dismiss manual"
            open={open}
            onOpenChange={onChange}
            notificationKey={sequence}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setSequence((value) => value + 1);
            setOpen(true);
          }}
        >
          Open confirmed notification
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          Close from host
        </button>
        <output data-testid="manual-event">{events}</output>
      </section>
      <section aria-label="Timed notification">
        <h2>Timed notification</h2>
        <div className="stage">
          <SourceToast
            title={timedTitle ? `New message ${timedTitle}` : 'New message'}
            description={timedDetail ? `A sample message ${timedDetail}` : 'A sample message arrived'}
            sourceLabel="Timed source"
            dismissLabel="Dismiss timed"
            duration={1000}
            open={timed}
            notificationKey={timedSequence}
            onOpenChange={(next, reason) => {
              setTimed(next);
              setTimedReason(reason);
            }}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setTimedSequence((value) => value + 1);
            setTimed(true);
          }}
        >
          Send timed notification
        </button>
        <button type="button" onClick={() => setTimed(false)}>
          Close timed from host
        </button>
        <button type="button" onClick={() => setTimedTitle((value) => value + 1)}>
          Update same-key title
        </button>
        <button type="button" onClick={() => setTimedDetail((value) => value + 1)}>
          Update same-key detail
        </button>
        <output data-testid="timed-event">{timedReason}</output>
      </section>
      <section aria-label="Controlled refusal">
        <h2>Controlled refusal</h2>
        <div className="stage">
          <SourceToast
            title="No notification yet"
            sourceLabel="Refused source"
            open={false}
            onOpenChange={() => setRejected((value) => value + 1)}
          />
        </div>
        <output data-testid="refused">{rejected}</output>
      </section>
      <section aria-label="Uncontrolled notification">
        <h2>Uncontrolled notification</h2>
        <div className="stage">
          <SourceToast
            title="Welcome"
            description="A local example"
            sourceLabel="Uncontrolled source"
            dismissLabel="Dismiss uncontrolled"
          />
        </div>
      </section>
      <section aria-label="Layering">
        <h2>Layering</h2>
        <div className="stage" style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setBehind((count) => count + 1)}
            style={{ position: 'absolute', left: 10, top: 18, width: 120, height: 44 }}
          >
            Underlying action
          </button>
          <SourceToast title="Example" sourceLabel="Layered source" />
        </div>
        <output data-testid="underlying-count">{behind}</output>
      </section>
      <section aria-label="Unkeyed notification">
        <h2>Unkeyed notification</h2>
        <div className="stage">
          <SourceToast
            title={`Message ${unkeyedTitle}`}
            description={`Detail ${unkeyedDetail}`}
            sourceLabel="Unkeyed source"
            ripple={false}
            dismissLabel="Dismiss unkeyed"
          />
        </div>
        <button type="button" onClick={() => setUnkeyedTitle((value) => value + 1)}>
          Update unkeyed title
        </button>
        <button type="button" onClick={() => setUnkeyedDetail((value) => value + 1)}>
          Update unkeyed detail
        </button>
      </section>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Verification />
  </StrictMode>,
);
