import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FilterChips, type FilterChipItem } from '../../src/filter-chips';
import { MorphicFilter } from '../../src/table-filter';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

const choices: FilterChipItem[] = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'beta', label: 'Beta' },
  { value: 'gamma', label: 'Gamma', disabled: true },
];

function Checks() {
  const [selected, setSelected] = useState(['alpha', 'beta']);
  const [request, setRequest] = useState('');
  const [mode, setMode] = useState<'accept' | 'refuse' | 'defer'>('accept');
  const [reduced, setReduced] = useState(false);
  const [variant, setVariant] = useState<'toggle' | 'applied'>('toggle');
  const [legacy, setLegacy] = useState([{ id: 'legacy', label: 'Legacy' }]);
  const add = useRef<HTMLButtonElement>(null);
  return (
    <MotionProvider reducedMotion={reduced}>
      <main style={{ display: 'grid', gap: 24, margin: '20px auto', padding: 20, maxWidth: 620 }}>
        <h1>Applied filter checks</h1>
        <section aria-label="Controlled applied filters">
          <FilterChips
            label="Applied filters"
            variant="applied"
            items={choices}
            value={selected}
            onValueChange={(next) => {
              setRequest(JSON.stringify(next));
              if (mode === 'accept') setSelected(next);
              if (mode === 'defer') setTimeout(() => setSelected(next), 250);
            }}
            emptyFocusRef={add}
          />
          <output data-testid="applied-request">{request}</output>
          <button ref={add} type="button" onClick={() => setSelected(['alpha', 'beta'])}>
            Restore filters
          </button>
          <button type="button" onClick={() => setMode(mode === 'accept' ? 'refuse' : 'accept')}>
            {mode === 'accept' ? 'Refuse removals' : 'Accept removals'}
          </button>
          <button type="button" onClick={() => setMode('defer')}>
            Defer removal
          </button>
          <button type="button" onClick={() => setReduced(!reduced)}>
            {reduced ? 'Restore motion' : 'Reduce motion'}
          </button>
          <button type="button">Other action</button>
        </section>
        <section aria-label="Uncontrolled applied filters">
          <FilterChips
            label="Uncontrolled filters"
            variant="applied"
            items={choices}
            defaultValue={['alpha', 'gamma']}
            onValueChange={(next) => setRequest(JSON.stringify(next))}
          />
        </section>
        <section aria-label="Switching variants">
          <FilterChips
            label="Shared choice"
            items={choices}
            defaultValue={['alpha', 'beta']}
            variant={variant}
          />
          <button type="button" onClick={() => setVariant(variant === 'toggle' ? 'applied' : 'toggle')}>
            Switch variant
          </button>
        </section>
        <section aria-label="Compatibility adapter">
          <MorphicFilter
            label="Legacy filters"
            items={legacy}
            onRemove={(id) => setLegacy((current) => current.filter((item) => item.id !== id))}
          />
        </section>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
