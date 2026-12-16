import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RadioGroup, SegmentedControl, GooeyTabs, MotionProvider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

const items = [
  { value: 'disabled', label: 'Disabled', disabled: true },
  { value: 'short', label: 'Day' },
  { value: 'long', label: 'Full month' },
];

function Fields() {
  const [value, setValue] = useState('short');
  const [wide, setWide] = useState(false);
  const [shape, setShape] = useState(3);
  return (
    <>
      <form id="settings">
        <SegmentedControl name="period" label="Period" items={items} />
        <SegmentedControl
          name="controlled"
          label="Controlled"
          items={items}
          value={value}
          onValueChange={setValue}
        />
        <SegmentedControl
          name="refused"
          label="Refused"
          items={items}
          value="short"
          onValueChange={() => {}}
        />
        <button type="reset">Reset</button>
      </form>
      <SegmentedControl name="linked" form="settings" label="External" defaultValue="long" items={items} />
      <GooeyTabs
        label="Editor"
        items={[
          { value: 'edit', label: 'Edit', content: <input aria-label="Draft" /> },
          { value: 'hidden', label: 'Unavailable', disabled: true, content: 'Not available' },
          { value: 'preview', label: 'Preview', content: 'Preview panel' },
        ]}
        keepMounted
        activateOnFocus={false}
      />
      <details>
        <summary>Advanced selection fixtures</summary>
        <div data-testid="selection-resize" style={{ width: wide ? 360 : 180 }}>
          <SegmentedControl
            name="scrollable"
            label="Scrollable choice"
            items={[
              { value: 'one', label: 'Day' },
              { value: 'two', label: 'Detailed week' },
              { value: 'three', label: 'Complete month' },
            ]}
          />
          <GooeyTabs
            label="Scrollable tabs"
            items={[
              { value: 'one', label: 'Overview', content: 'Overview content' },
              { value: 'two', label: 'Detailed activity', content: 'Activity content' },
              { value: 'three', label: 'Long history', content: 'History content' },
            ]}
          />
        </div>
        <button type="button" onClick={() => setWide((current) => !current)}>
          Resize selection fixtures
        </button>
        <div data-testid="selection-rtl" style={{ width: 220 }}>
          <SegmentedControl
            dir="rtl"
            name="rtl-period"
            label="RTL choice"
            items={[
              { value: 'one', label: 'First' },
              { value: 'disabled', label: 'Disabled choice', disabled: true },
              { value: 'three', label: 'Last choice' },
            ]}
          />
          <GooeyTabs
            dir="rtl"
            label="RTL tabs"
            items={[
              { value: 'one', label: 'First tab', content: 'First content' },
              { value: 'two', label: 'Second tab', content: 'Second content' },
              { value: 'three', label: 'Third tab', content: 'Third content' },
            ]}
          />
        </div>
        <MotionProvider fusionBlur={0}>
          <SegmentedControl
            label="Clear seam"
            items={[
              {
                value: 'a',
                label: (
                  <>
                    <svg
                      data-testid="selection-icon"
                      aria-hidden="true"
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                    >
                      <circle cx="6" cy="6" r="4" fill="currentColor" />
                    </svg>
                    Near
                  </>
                ),
              },
              { value: 'b', label: 'Far' },
            ]}
          />
        </MotionProvider>
        <label>
          Corner exponent
          <input
            type="range"
            aria-label="Corner exponent"
            min={2}
            max={5}
            step={1}
            value={shape}
            onChange={(event) => setShape(Number(event.currentTarget.value))}
          />
        </label>
        <MotionProvider superellipse={shape}>
          <div data-testid="shape-fixture" style={{ width: 320 }}>
            <SegmentedControl
              label="Lamé values"
              items={[
                { value: 'one', label: 'One' },
                { value: 'two', label: 'Longer two' },
                { value: 'three', label: 'Three' },
              ]}
            />
            <SegmentedControl
              label="Short values"
              items={[
                { value: 'one', label: 'A' },
                { value: 'two', label: 'B' },
                { value: 'three', label: 'C' },
              ]}
            />
            <GooeyTabs
              label="Lamé tabs"
              items={[
                { value: 'one', label: 'One', content: 'One panel' },
                { value: 'two', label: 'Longer two', content: 'Two panel' },
                { value: 'three', label: 'Three', content: 'Three panel' },
              ]}
            />
          </div>
        </MotionProvider>
      </details>
    </>
  );
}

function RadioPresentation() {
  const [segmented, setSegmented] = useState(false);
  return (
    <form id="presentation">
      <RadioGroup label="Period" name="period" items={items} defaultValue="short" segmented={segmented} />
      <button type="button" onClick={() => setSegmented((value) => !value)}>
        Change presentation
      </button>
      <button type="reset">Reset</button>
    </form>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>{location.search === '?presentation' ? <RadioPresentation /> : <Fields />}</StrictMode>,
);
