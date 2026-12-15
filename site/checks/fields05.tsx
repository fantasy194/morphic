import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { MotionProvider } from '../../src/motion';
import { AdaptiveValidation, FluidSearch, LiquidInput } from '../../src/field-surfaces';
import '@fantasy194/morphic/styles.css';
import './fixture.css';
import LiquidInputExample from '../examples/LiquidInput';
import FluidSearchExample from '../examples/FluidSearch';
import AdaptiveValidationExample from '../examples/AdaptiveValidation';

function Checks() {
  const [refusals, setRefusals] = React.useState(0);
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState(false);
  const [refusedOpens, setRefusedOpens] = React.useState(0);
  const [submits, setSubmits] = React.useState(0);
  const [value, setValue] = React.useState('');
  const [exponent, setExponent] = React.useState(3);
  const [blur, setBlur] = React.useState(4);
  const [reduced, setReduced] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const changed = value.includes('@') ? 'valid' : value ? 'invalid' : 'idle';
  const filters = (
    <fieldset>
      <legend>Task status</legend>
      <label>
        <input
          type="checkbox"
          checked={active}
          onChange={(event) => setActive(event.currentTarget.checked)}
        />{' '}
        In progress
      </label>
      <button type="button" onClick={() => setActive(false)}>
        Reset filters
      </button>
    </fieldset>
  );
  return (
    <MotionProvider superellipse={exponent} fusionBlur={blur} reducedMotion={reduced}>
      <main>
        <h1>Input surfaces</h1>
        <div>
          <button type="button" onClick={() => setExponent(5)}>
            Exponent five
          </button>
          <button type="button" onClick={() => setBlur((old) => (old ? 0 : 4))}>
            Toggle seam blur
          </button>
          <button type="button" onClick={() => setReduced((old) => !old)}>
            Toggle reduced motion
          </button>
          <button type="button" onClick={() => inputRef.current?.focus()}>
            Focus title
          </button>
          <button
            type="button"
            onClick={() =>
              (document.documentElement.dataset.mpTheme =
                document.documentElement.dataset.mpTheme === 'dark' ? 'light' : 'dark')
            }
          >
            Toggle theme
          </button>
        </div>
        <form id="fields" onSubmit={(event) => event.preventDefault()}>
          <LiquidInput
            ref={inputRef}
            label="Task name"
            name="task"
            defaultValue="Review plan"
            clearLabel="Clear task"
            hint="Use a short task title."
          />
          <LiquidInput
            label="Refused edit"
            name="refused"
            value="Protected"
            onValueChange={() => setRefusals((n) => n + 1)}
            clearLabel="Clear protected"
          />
          <LiquidInput label="Read only" defaultValue="Read only" readOnly clearLabel="Clear read only" />
          <LiquidInput label="Disabled field" defaultValue="Disabled" disabled clearLabel="Clear disabled" />
          <button type="reset">Reset fields</button>
          <output data-testid="refusals">{refusals}</output>
        </form>
        <form id="outside">
          <button type="reset">Reset external</button>
        </form>
        <LiquidInput
          label="External field"
          form="outside"
          name="outside"
          defaultValue="Original"
          clearLabel="Clear external"
        />
        <form onReset={(event) => event.preventDefault()}>
          <LiquidInput label="Canceled reset" defaultValue="Starting" clearLabel="Clear canceled" />
          <button type="reset">Cancel reset</button>
        </form>
        <section aria-label="Search">
          <FluidSearch
            label="Search tasks"
            hideLabel
            name="query"
            value={query}
            onValueChange={setQuery}
            filterLabel={`Task filters, ${active ? 1 : 0} active`}
            filterTitle="Filter tasks"
            filters={filters}
          />
          <output data-testid="query">{query}</output>
          <output data-testid="filter">{active ? 'active' : 'all'}</output>
          <FluidSearch label="Disabled search" filters={filters} disabled />
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setSubmits((n) => n + 1);
            }}
          >
            <FluidSearch
              label="Search in form"
              filters={filters}
              filterLabel="Form filters"
              filterTitle="Form filter options"
            />
            <button type="submit">Submit search</button>
          </form>
          <output data-testid="search-submits">{submits}</output>
          <FluidSearch
            label="Refused search"
            filters={filters}
            filterLabel="Refused filters"
            open={false}
            onOpenChange={() => setRefusedOpens((n) => n + 1)}
          />
          <output data-testid="refused-opens">{refusedOpens}</output>
        </section>
        <section aria-label="Validation">
          <AdaptiveValidation
            label="Email"
            type="email"
            value={value}
            onValueChange={setValue}
            hint="An email address"
            status={changed}
            statusLabel={changed === 'valid' ? 'Valid format' : changed === 'invalid' ? 'Check format' : ''}
            message={
              changed === 'invalid'
                ? 'Enter a complete email.'
                : changed === 'valid'
                  ? 'Format only. Address is not verified.'
                  : ''
            }
          />
        </section>
        <section aria-label="Narrow and RTL" style={{ maxWidth: 220 }} dir="rtl">
          <LiquidInput label="اسم المهمة" defaultValue="مراجعة" clearLabel="مسح المهمة" />
          <FluidSearch
            label="ابحث عن المهام"
            filterLabel="مرشحات البحث"
            filterTitle="مرشحات"
            filters={<button type="button">إعادة الضبط</button>}
          />
        </section>
        <section
          aria-label="Scaled host"
          style={{ width: 220, transform: 'scale(.75)', transformOrigin: 'top left' }}
        >
          <LiquidInput label="Scaled title" defaultValue="Design" clearLabel="Clear scaled" />
        </section>
      </main>
    </MotionProvider>
  );
}

const root = document.getElementById('root')!;
const params = new URLSearchParams(location.search);
if (params.has('examples')) {
  const locale = params.get('examples') || 'en';
  createRoot(root).render(
    <MotionProvider>
      <main>
        <h1>{locale === 'zh' ? '输入控件' : 'Input components'}</h1>
        <section>
          <h2>Liquid Input</h2>
          <LiquidInputExample locale={locale} />
        </section>
        <section>
          <h2>Fluid Search</h2>
          <FluidSearchExample locale={locale} />
        </section>
        <section>
          <h2>Adaptive Validation</h2>
          <AdaptiveValidationExample locale={locale} />
        </section>
      </main>
    </MotionProvider>,
  );
} else if (params.has('hydrate')) {
  root.innerHTML = renderToString(<Checks />);
  root.dataset.hydrationErrors = '0';
  hydrateRoot(root, <Checks />, { onRecoverableError: () => (root.dataset.hydrationErrors = '1') });
} else {
  createRoot(root).render(<Checks />);
}
