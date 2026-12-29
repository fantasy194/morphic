import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dialog, MotionProvider, Select } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import { useSheetWidth } from '../../src/hooks/sheet-width';

const items = ['Alpha', 'Beta', 'Gamma'].map((label) => ({ value: label.toLowerCase(), label }));
const params = new URLSearchParams(location.search);
document.documentElement.dataset.mpTheme = params.get('theme') || 'light';
let retryAttempts = 0;
function WidthProbe() {
  const trigger = useRef<HTMLButtonElement>(null);
  const { width } = useSheetWidth(trigger, true);
  return (
    <main>
      <button ref={trigger} style={{ width: '50vw', boxSizing: 'border-box' }}>
        Width probe
      </button>
      <output aria-label="Measured width">{width ?? ''}</output>
    </main>
  );
}
function App() {
  const [proposal, setProposal] = useState('');
  const [submitted, setSubmitted] = useState('');
  return (
    <MotionProvider>
      <main>
        <Select
          label="Search choice"
          items={items}
          searchable
          clearable
          allowCustomValue
          defaultValue="alpha"
          name="search"
        />
        <form
          id="form"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(JSON.stringify(Array.from(new FormData(event.currentTarget).entries())));
          }}
        >
          <Select
            label="Draft choice"
            items={items}
            multiple
            defaultValue={['alpha']}
            name="topic"
            selectionMode="apply"
            searchable
            clearable
            maxValues={2}
          />
          <button type="submit">Submit</button>
          <button type="reset">Reset</button>
          <output aria-label="Submitted">{submitted}</output>
        </form>
        <Select
          label="Refused choice"
          items={items}
          multiple
          value={['alpha']}
          name="refused"
          form="form"
          onValueChange={(next) => setProposal(next.join(','))}
          selectionMode="apply"
        />
        <output aria-label="Proposal">{proposal}</output>
        <Select
          label="Over limit"
          items={items}
          multiple
          defaultValue={['alpha', 'beta', 'gamma']}
          maxValues={1}
        />
        <Select
          label="Rendered choice"
          items={items}
          defaultValue="alpha"
          renderValue={(item) => <strong>Selected {item.label}</strong>}
          renderOption={(item) => <span>{item.label} detail</span>}
        />
        <Select
          label="Remote choice"
          items={[]}
          searchable
          searchDebounceMs={5}
          loadOptions={async ({ query, cursor }) => {
            await new Promise((resolve) => setTimeout(resolve, query === 'old' ? 350 : 30));
            if (query === 'error') throw new Error('Load failed');
            if (query === 'retry') {
              if (retryAttempts++ === 0) throw new Error('Try again');
              return { items: [{ value: 'retried', label: 'Retried result' }] };
            }
            if (query === 'old') return { items: [{ value: 'old', label: 'Old result' }] };
            if (query === 'new') return { items: [{ value: 'new', label: 'New result' }] };
            if (query === 'loop') return { items: [{ value: 'cycle', label: 'Cycle' }], nextCursor: 1 };
            return cursor === undefined
              ? { items: [{ value: 'one', label: 'One' }], nextCursor: 1 }
              : {
                  items: [
                    { value: 'one', label: 'One' },
                    { value: 'two', label: 'Two' },
                  ],
                };
          }}
        />
        <Dialog title="Preferences" trigger="Open preferences">
          <Select label="Nested choice" items={items} searchable defaultValue="alpha" />
        </Dialog>
      </main>
    </MotionProvider>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>{params.has('width-probe') ? <WidthProbe /> : <App />}</StrictMode>,
);
