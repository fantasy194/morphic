import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { AIComposer } from '../../src/ai-composer';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

const suggestions = [
  { id: 'blockers', label: 'Summarize blockers', text: 'blocked tasks' },
  { id: 'summary', label: 'Draft a summary', text: 'iteration summary' },
];

function Checks() {
  const [draft, setDraft] = React.useState('Review pending work');
  const [accepted, setAccepted] = React.useState<string[]>([]);
  const [rejected, setRejected] = React.useState(0);
  const [rejectedInserted, setRejectedInserted] = React.useState(0);
  const [shown, setShown] = React.useState(true);
  const [disabled, setDisabled] = React.useState(false);
  const [exponent, setExponent] = React.useState(3);
  return (
    <main style={{ maxWidth: 500, padding: 12 }}>
      <h1>AI Composer checks</h1>
      <section data-testid="accepted">
        <h2>Editable draft</h2>
        <MotionProvider stiffness={35} damping={1} superellipse={exponent}>
          {shown && (
            <AIComposer
              label="Draft"
              value={draft}
              onValueChange={setDraft}
              suggestions={suggestions}
              onSuggestionInsert={(suggestion) => setAccepted((current) => [...current, suggestion.id])}
              onSend={() => false}
              disabled={disabled}
            />
          )}
        </MotionProvider>
        <button type="button" onClick={() => setDraft('External replacement')}>
          Replace externally
        </button>
        <button type="button" onClick={() => setShown(false)}>
          Unmount
        </button>
        <button type="button" onClick={() => setDisabled((current) => !current)}>
          Toggle disabled
        </button>
        <button type="button" onClick={() => setExponent(5)}>
          Square corners
        </button>
        <output data-testid="accepted-list">{JSON.stringify(accepted)}</output>
      </section>
      <section data-testid="refused">
        <h2>Controlled rejection</h2>
        <MotionProvider stiffness={35} damping={1}>
          <AIComposer
            label="Refused"
            value="Held"
            onValueChange={() => setRejected((current) => current + 1)}
            onSuggestionInsert={() => setRejectedInserted((current) => current + 1)}
            suggestions={suggestions}
            onSend={() => false}
          />
        </MotionProvider>
        <output data-testid="rejected-count">{rejected}</output>
        <output data-testid="rejected-inserted">{rejectedInserted}</output>
      </section>
      <section data-testid="reduced">
        <h2>Reduced motion</h2>
        <MotionProvider reducedMotion>
          <AIComposer label="Reduced" defaultValue="A " suggestions={suggestions} onSend={() => true} />
        </MotionProvider>
      </section>
      <section data-testid="form">
        <h2>Native form</h2>
        <form id="prompt-form">
          <MotionProvider stiffness={35} damping={1}>
            <AIComposer
              label="Form draft"
              name="prompt"
              defaultValue="Initial"
              suggestions={suggestions}
              onSend={() => true}
            />
          </MotionProvider>
          <button type="reset">Reset</button>
        </form>
      </section>
      <section data-testid="limited">
        <h2>Maximum length</h2>
        <AIComposer
          label="Limited"
          defaultValue="1234"
          maxLength={6}
          suggestions={suggestions}
          onSend={() => true}
        />
      </section>
      <section data-testid="readonly">
        <h2>Read only</h2>
        <AIComposer
          label="Read only"
          defaultValue="Existing"
          readOnly
          suggestions={suggestions}
          onSend={() => true}
        />
      </section>
      <section data-testid="long">
        <h2>Long inserted prompt</h2>
        <MotionProvider stiffness={35} damping={1}>
          <AIComposer
            label="Long draft"
            suggestions={[
              {
                id: 'long',
                label: 'Insert detailed prompt',
                text: 'Review these project tasks and their blockers. '.repeat(8),
              },
            ]}
            onSend={() => true}
          />
        </MotionProvider>
      </section>
      <section data-testid="invalid">
        <h2>Invalid field with custom focus tint</h2>
        <div style={{ '--mp-focus-wash': '23%' } as React.CSSProperties}>
          <MotionProvider stiffness={35} damping={1}>
            <AIComposer
              label="Invalid draft"
              defaultValue="Existing project note"
              aria-invalid="true"
              suggestions={suggestions}
              onSend={() => false}
            />
          </MotionProvider>
        </div>
      </section>
      <section data-testid="scaled">
        <h2>Scaled container</h2>
        <div style={{ transform: 'scale(0.8)', transformOrigin: 'top left', width: 370 }}>
          <MotionProvider stiffness={35} damping={1}>
            <AIComposer
              label="Scaled draft"
              defaultValue="Project note"
              suggestions={suggestions}
              onSend={() => false}
            />
          </MotionProvider>
        </div>
      </section>
      <section data-testid="sharp">
        <h2>Unblurred joint</h2>
        <MotionProvider stiffness={35} damping={1} fusionBlur={0} superellipse={5}>
          <AIComposer
            label="Unblurred draft"
            defaultValue="Project note"
            suggestions={suggestions}
            onSend={() => false}
          />
        </MotionProvider>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Checks />
  </React.StrictMode>,
);
