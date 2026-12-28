import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Input } from '../../src/field-surfaces';
import { LiquidTokens } from '../../src/liquid-tokens';
import { MotionProvider } from '../../src/motion';
import Example from '../examples/FieldLabel';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function Checks() {
  const [required, setRequired] = React.useState(true);
  const [theme, setTheme] = React.useState('light');
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    document.documentElement.dataset.mpTheme = theme;
  }, [theme]);
  return (
    <MotionProvider reducedMotion={reduced}>
      <main>
        <h1>Field label checks</h1>
        <div>
          <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>Toggle theme</button>{' '}
          <button onClick={() => setReduced(!reduced)}>Toggle reduced motion</button>{' '}
          <button onClick={() => setRequired(!required)}>Toggle required</button>
        </div>
        <section aria-label="English example">
          <Example />
        </section>
        <section aria-label="Chinese example">
          <Example locale="zh" />
        </section>
        <section aria-label="Existing fields">
          <Input id="builtin-input" label="Shared input" required={required} requiredIndicator="Required" />
          <Input label="Hidden input label" hideLabel />
          <LiquidTokens
            id="builtin-tokens"
            label="Shared tokens"
            defaultValue={['One']}
            required={required}
            requiredIndicator="Required"
          />
        </section>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
