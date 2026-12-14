import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionProvider } from '../../src/motion';
import { FilterChips, type FilterChipItem } from '../../src/filter-chips';
import FilterChipsExample from '../examples/FilterChips';
import '../../src/tokens.css';
import '../../src/filter-chips.css';
import '../../src/rolling-number.css';

const items: FilterChipItem[] = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'bravo', label: 'Bravo' },
  { value: 'charlie', label: 'Charlie' },
  { value: 'delta', label: 'Delta', disabled: true },
  { value: 'echo', label: 'Echo' },
];

function ChipChecks() {
  const [controlled, setControlled] = useState<string[]>(['alpha', 'bravo']);
  const [changes, setChanges] = useState(0);
  const [rejected, setRejected] = useState(0);
  const [narrow, setNarrow] = useState(true);
  const [blur, setBlur] = useState(4);
  const [radius, setRadius] = useState(16);
  const [dark, setDark] = useState(false);
  return (
    <MotionProvider fusionBlur={blur} radius={radius}>
      <main data-mp-theme={dark ? 'dark' : 'light'}>
        <h1>Filter chips verification</h1>
        <div className="check-controls">
          <button type="button" onClick={() => setNarrow((current) => !current)}>
            {narrow ? 'Make wide' : 'Make narrow'}
          </button>
          <button type="button" onClick={() => setDark((current) => !current)}>
            Toggle theme
          </button>
          <button type="button" onClick={() => setBlur((current) => (current === 0 ? 4 : 0))}>
            Toggle blur
          </button>
          <button type="button" onClick={() => setRadius((current) => (current === 3 ? 16 : 3))}>
            Toggle radius
          </button>
        </div>
        <section>
          <h2>Controlled filters</h2>
          <div className="chip-width" style={{ width: narrow ? 260 : 430 }}>
            <FilterChips
              label="Controlled filters"
              items={items}
              value={controlled}
              onValueChange={(next) => {
                setControlled(next);
                setChanges((count) => count + 1);
              }}
            />
          </div>
          <output data-testid="controlled-value">{controlled.join(',')}</output>
          <output data-testid="controlled-changes">{changes}</output>
        </section>
        <section>
          <h2>Uncontrolled filters</h2>
          <div className="chip-width" style={{ width: 430 }}>
            <FilterChips label="Uncontrolled filters" items={items} defaultValue={['alpha', 'bravo']} />
          </div>
        </section>
        <section>
          <h2>Rejected controlled change</h2>
          <div className="chip-width" style={{ width: 430 }}>
            <FilterChips
              label="Rejected filters"
              items={items}
              value={['alpha']}
              onValueChange={() => setRejected((count) => count + 1)}
            />
          </div>
          <output data-testid="rejected-changes">{rejected}</output>
        </section>
        <section>
          <h2>All selected, multiple rows</h2>
          <div className="chip-width" style={{ width: narrow ? 260 : 430 }}>
            <FilterChips
              label="Wrapped filters"
              items={items}
              defaultValue={items.map((item) => item.value)}
            />
          </div>
        </section>
        <section data-testid="places-demo">
          <h2>Place search example</h2>
          <FilterChipsExample />
        </section>
        <section>
          <h2>Disabled and icon-only controls</h2>
          <div className="chip-width" style={{ width: 430 }}>
            <FilterChips label="Disabled group" items={items} defaultValue={['alpha']} disabled />
            <FilterChips
              label="Icon filters"
              items={[
                {
                  value: 'nearby',
                  label: (
                    <svg
                      aria-hidden="true"
                      width="15"
                      height="15"
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    >
                      <circle cx="8" cy="8" r="5" />
                      <circle cx="8" cy="8" r="1.5" />
                    </svg>
                  ),
                  ariaLabel: 'Nearby',
                },
              ]}
            />
            <FilterChips
              label="Long label"
              items={[{ value: 'long', label: 'A very long filter label that stays within its container' }]}
            />
          </div>
        </section>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ChipChecks />
  </StrictMode>,
);
