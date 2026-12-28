import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Icon, Input, MotionProvider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function Checks() {
  const [compact, setCompact] = React.useState(true);
  const [loading, setLoading] = React.useState(false);
  const [rtl, setRtl] = React.useState(false);
  const [query, setQuery] = React.useState('Sample');
  const [edits, setEdits] = React.useState(0);
  const [exponent, setExponent] = React.useState(3);
  const density = compact ? 'compact' : 'default';
  return (
    <MotionProvider superellipse={exponent}>
      <main style={{ maxWidth: 380, margin: 16, color: 'var(--mp-text)' }}>
        <form
          style={{ display: 'grid', gap: 14 }}
          dir={rtl ? 'rtl' : 'ltr'}
          onSubmit={(event) => event.preventDefault()}
        >
          <Input label="Default" defaultValue="Plain" />
          <Input
            label="Text"
            name="text"
            density={density}
            size={14}
            defaultValue="Sample"
            hint="Short hint"
          />
          <Input
            label="Search"
            name="query"
            density={density}
            type="search"
            size={18}
            clearable
            clearLabel="Clear search"
            value={query}
            onValueChange={(value) => {
              setQuery(value);
              setEdits((count) => count + 1);
            }}
            loading={loading && { dots: false }}
          />
          <Input
            label="Password"
            density={density}
            type="password"
            clearable
            clearLabel="Clear password"
            autoComplete="off"
          />
          <Input
            label="Filters"
            density={density}
            defaultValue="Example"
            filters={{ content: <button type="button">Apply</button> }}
            clearable
            clearLabel="Clear filters"
            endAction={{
              label: 'Confirm',
              icon: <Icon name="check" />,
              onClick: () => setLoading((active) => !active),
            }}
          />
          <Input
            label="Validation"
            density={density}
            status="valid"
            statusLabel="Valid"
            defaultValue="Sample"
            clearable
            clearLabel="Clear result"
          />
          <Input
            label="Read only"
            density={density}
            readOnly
            defaultValue="Sample"
            clearable
            clearLabel="Clear locked"
          />
          <Input
            label="Disabled"
            density={density}
            disabled
            defaultValue="Sample"
            clearable
            clearLabel="Clear disabled"
          />
        </form>
        <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setCompact((value) => !value)}>
            Density
          </button>
          <button type="button" onClick={() => setRtl((value) => !value)}>
            Direction
          </button>
          <button type="button" onClick={() => setExponent((value) => (value === 3 ? 5 : 3))}>
            Shape
          </button>
          <button type="button" onClick={() => setLoading((value) => !value)}>
            Loading
          </button>
          <output data-testid="edits">{edits}</output>
        </div>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
