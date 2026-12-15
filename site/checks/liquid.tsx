import * as React from 'react';
import { createRoot } from 'react-dom/client';
import {
  GooeyDraggable,
  LiquidSlider,
  LiquidTransition,
  MetaballLoader,
  MotionProvider,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function LiquidChecks() {
  const [value, setValue] = React.useState(40);
  const [committed, setCommitted] = React.useState(-1);
  const [commits, setCommits] = React.useState(0);
  const [volumeChanges, setVolumeChanges] = React.useState(0);
  const [volumeCommits, setVolumeCommits] = React.useState(0);
  const [rejectedSlider, setRejectedSlider] = React.useState(0);
  const [attached, setAttached] = React.useState(false);
  const [changes, setChanges] = React.useState(0);
  const [rejected, setRejected] = React.useState(0);
  const [step, setStep] = React.useState(0);
  const [paused, setPaused] = React.useState(false);

  return (
    <MotionProvider>
      <main>
        <h1>Liquid controls verification</h1>
        <form id="slider-form">
          <LiquidSlider
            label="Level"
            name="level"
            value={value}
            onValueChange={setValue}
            formatValue={(current) => `${current}%`}
            onValueCommitted={(next) => {
              setCommitted(next);
              setCommits((count) => count + 1);
            }}
            startLabel="Low"
            endLabel="High"
          />
          <output data-testid="value">{value}</output>
          <output data-testid="committed">{committed}</output>
          <output data-testid="commits">{commits}</output>
        </form>
        <form id="uncontrolled-slider-form">
          <LiquidSlider
            label="Volume"
            name="volume"
            defaultValue={35}
            onValueChange={() => setVolumeChanges((count) => count + 1)}
            onValueCommitted={() => setVolumeCommits((count) => count + 1)}
          />
          <button type="reset">Reset volume</button>
          <output data-testid="volume-changes">{volumeChanges}</output>
          <output data-testid="volume-commits">{volumeCommits}</output>
        </form>
        <section aria-label="Disabled slider">
          <LiquidSlider
            label="Disabled volume"
            defaultValue={28}
            disabled
            maxActionLabel="Maximum disabled volume"
          />
        </section>
        <section aria-label="Rejected slider">
          <LiquidSlider
            label="Locked value"
            value={25}
            onValueChange={() => setRejectedSlider((count) => count + 1)}
          />
          <output data-testid="rejected-slider">{rejectedSlider}</output>
        </section>
        <section aria-label="Attach item">
          <GooeyDraggable
            label="Item"
            targetLabel="Group"
            attached={attached}
            onAttachedChange={(next) => {
              setAttached(next);
              setChanges((count) => count + 1);
            }}
          />
          <output data-testid="attached">{String(attached)}</output>
          <output data-testid="changes">{changes}</output>
        </section>
        <section aria-label="Rejected attachment">
          <GooeyDraggable
            label="Rejected item"
            targetLabel="Group"
            attached={false}
            onAttachedChange={() => setRejected((count) => count + 1)}
          />
          <output data-testid="rejected">{rejected}</output>
        </section>
        <section aria-label="Localized attachment">
          <GooeyDraggable
            label="文件"
            targetLabel="文件组"
            messages={{
              attach: '将文件加入文件组',
              detach: '从文件组移除文件',
              attached: '文件已加入文件组',
              separate: '文件尚未加入文件组',
              releaseToAttach: '松开或按 Enter 加入文件组',
              moveToward: '将文件移向文件组',
              instructions: '点击或轻触可以加入或移除。',
            }}
          />
        </section>
        <section aria-label="Confirmed progress">
          <LiquidTransition steps={['Pending', 'Booking', 'Done']} active={step} />
          <button type="button" onClick={() => setStep((current) => (current + 1) % 3)}>
            Advance
          </button>
        </section>
        <section aria-label="Loading indicators">
          <MetaballLoader label="Loading data" paused={paused} />
          <button type="button" onClick={() => setPaused((current) => !current)}>
            {paused ? 'Resume loader' : 'Pause loader'}
          </button>
          <MotionProvider reducedMotion>
            <MetaballLoader label="Quiet loader" />
          </MotionProvider>
        </section>
        <MotionProvider fusionBlur={0}>
          <section aria-label="Sharp fusion">
            <LiquidSlider label="Sharp stop" defaultValue={100} />
            <MetaballLoader label="Sharp loader" />
          </section>
        </MotionProvider>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<LiquidChecks />);
