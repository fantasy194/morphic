import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SegmentedControl, GooeyTabs } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

const items = [
  { value: 'disabled', label: 'Disabled', disabled: true },
  { value: 'short', label: 'Day' },
  { value: 'long', label: 'Full month' },
];

function Fields() {
  const [value, setValue] = useState('short');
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
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Fields />
  </StrictMode>,
);
