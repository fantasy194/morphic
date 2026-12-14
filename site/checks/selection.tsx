import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SegmentedControl, GooeyTabs, MotionProvider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

const items = [
  { value: 'disabled', label: 'Disabled', disabled: true },
  { value: 'short', label: 'Day' },
  { value: 'long', label: 'Full month' },
];

function Fields() {
  const [value, setValue] = useState('short');
  const [wide, setWide] = useState(false);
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
      </details>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Fields />
  </StrictMode>,
);
