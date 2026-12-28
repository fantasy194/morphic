import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { LiquidTokens } from '../../src/liquid-tokens';
import { MotionProvider } from '../../src/motion';
import TokenBatch from '../examples/TokenBatch';
import InputSuggestion from '../examples/InputSuggestion';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function Checks() {
  const [tokens, setTokens] = React.useState<string[]>(['3']);
  const [proposed, setProposed] = React.useState<string[]>([]);
  const [acceptance, setAcceptance] = React.useState('accept');
  const [submissions, setSubmissions] = React.useState('');
  const [theme, setTheme] = React.useState('light');
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    document.documentElement.dataset.mpTheme = theme;
  }, [theme]);
  return (
    <MotionProvider reducedMotion={reduced}>
      <main>
        <h1>Production form checks</h1>
        <div>
          <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>Toggle theme</button>{' '}
          <button onClick={() => setReduced(!reduced)}>Toggle reduced motion</button>
        </div>
        <section aria-label="Batch example">
          <TokenBatch />
        </section>
        <section aria-label="Suggestion example">
          <InputSuggestion />
        </section>
        <section aria-label="Chinese examples">
          <TokenBatch locale="zh" />
          <InputSuggestion locale="zh" />
        </section>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSubmissions(JSON.stringify([...new FormData(event.currentTarget)]));
          }}
        >
          <LiquidTokens
            label="Controlled numbers"
            name="number"
            required
            requiredIndicator="Required"
            value={tokens}
            onValueChange={(next) => {
              setProposed(next);
              if (acceptance === 'accept') setTokens(next);
              if (acceptance === 'partial') setTokens(next.slice(0, -1));
            }}
            separators={[',', ' ', ';']}
            parseToken={(text) =>
              /^\d+$/.test(text) ? { value: String(Number(text)) } : { error: `Invalid: ${text}` }
            }
          />
          <label>
            Acceptance
            <select value={acceptance} onChange={(event) => setAcceptance(event.currentTarget.value)}>
              <option value="accept">Accept</option>
              <option value="reject">Reject</option>
              <option value="partial">Partial</option>
            </select>
          </label>
          <output data-testid="controlled-values">{JSON.stringify(tokens)}</output>
          <button type="button" onClick={() => setTokens(proposed)}>
            Accept previous request
          </button>
          <button type="submit">Submit</button>
          <button type="reset">Reset</button>
          <output data-testid="submitted">{submissions}</output>
        </form>
        <LiquidTokens label="Unconfigured labels" defaultValue={[]} />
        <LiquidTokens label="Special separators" separators={['-', ']', '[', '\\']} />
        <LiquidTokens label="Canceled paste" separators={[',']} onPaste={(event) => event.preventDefault()} />
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
