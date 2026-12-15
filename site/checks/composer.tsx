import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { ChatComposer, MotionProvider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

function ComposerChecks() {
  const [draft, setDraft] = React.useState('');
  const [sent, setSent] = React.useState<string[]>([]);
  const [voice, setVoice] = React.useState(0);
  const [rejectedChanges, setRejectedChanges] = React.useState(0);
  const [asyncDraft, setAsyncDraft] = React.useState('');
  const [asyncSent, setAsyncSent] = React.useState('');
  const [showAsync, setShowAsync] = React.useState(true);
  const [attempts, setAttempts] = React.useState(0);
  const [replaceDraft, setReplaceDraft] = React.useState('Original');
  const [clearRequests, setClearRequests] = React.useState(0);
  const [cornerExponent, setCornerExponent] = React.useState(3);
  const resolver = React.useRef<{
    resolve: (accepted: boolean) => void;
    reject: (error: Error) => void;
  } | null>(null);
  return (
    <main>
      <h1>Composer verification</h1>
      <section>
        <h2>Interactive</h2>
        <div className="stage" data-testid="primary-stage">
          <MotionProvider stiffness={10} damping={0.85} superellipse={cornerExponent}>
            <ChatComposer
              label="Message"
              value={draft}
              onValueChange={setDraft}
              onSend={(text) => {
                setSent((items) => [...items, text]);
              }}
              onAttach={() => setDraft((text) => `${text}prompt`)}
              attachLabel="Add prompt"
              onVoice={() => setVoice((count) => count + 1)}
            />
          </MotionProvider>
        </div>
        <label>
          Corner exponent
          <input
            type="range"
            min="2"
            max="5"
            step="0.5"
            value={cornerExponent}
            onChange={(event) => setCornerExponent(Number(event.currentTarget.value))}
          />
        </label>
        <output data-testid="sent">{JSON.stringify(sent)}</output>
        <output data-testid="voice">{voice}</output>
      </section>
      <section>
        <h2>Controlled rejection</h2>
        <div className="stage">
          <ChatComposer
            label="Rejected draft"
            value="Fixed"
            onValueChange={() => setRejectedChanges((n) => n + 1)}
            onSend={() => false}
          />
        </div>
        <output data-testid="rejected-changes">{rejectedChanges}</output>
        <div className="stage">
          <ChatComposer
            label="Refused clear"
            value="Parent retains"
            onValueChange={() => setClearRequests((count) => count + 1)}
            onSend={() => true}
          />
        </div>
        <output data-testid="clear-requests">{clearRequests}</output>
        <div className="stage">
          <ChatComposer
            label="Replaced draft"
            value={replaceDraft}
            onValueChange={setReplaceDraft}
            onSend={() => {
              setReplaceDraft('Follow-up');
            }}
          />
        </div>
      </section>
      <section>
        <h2>Asynchronous send</h2>
        {showAsync && (
          <div className="stage">
            <ChatComposer
              label="Async draft"
              value={asyncDraft}
              onValueChange={setAsyncDraft}
              onSend={(text) => {
                setAsyncSent(text);
                setAttempts((count) => count + 1);
                return new Promise<boolean>((resolve, reject) => {
                  resolver.current = { resolve, reject };
                });
              }}
            />
          </div>
        )}
        <div>
          <button
            type="button"
            onClick={() => {
              resolver.current?.resolve(true);
              resolver.current = null;
            }}
          >
            Accept send
          </button>{' '}
          <button
            type="button"
            onClick={() => {
              resolver.current?.resolve(false);
              resolver.current = null;
            }}
          >
            Reject send
          </button>{' '}
          <button
            type="button"
            onClick={() => {
              resolver.current?.reject(new Error('Example failure'));
              resolver.current = null;
            }}
          >
            Fail send
          </button>{' '}
          <button type="button" onClick={() => setShowAsync(false)}>
            Unmount async composer
          </button>
        </div>
        <output data-testid="async-sent">{asyncSent}</output>
        <output data-testid="attempts">{attempts}</output>
        <output data-testid="async-draft">{asyncDraft}</output>
      </section>
      <section>
        <h2>Disabled and reduced motion</h2>
        <div className="stage">
          <ChatComposer
            label="Disabled draft"
            defaultValue="Unavailable"
            disabled
            onSend={() => true}
            onAttach={() => {}}
            onVoice={() => {}}
          />
        </div>
        <div className="stage">
          <MotionProvider reducedMotion>
            <ChatComposer label="Reduced draft" onSend={() => true} />
          </MotionProvider>
        </div>
        <div className="stage">
          <MotionProvider stiffness={28} fusionBlur={0}>
            <ChatComposer label="Sharp draft" onSend={() => true} />
          </MotionProvider>
        </div>
        <div className="stage">
          <MotionProvider stiffness={28} fusionBlur={10}>
            <ChatComposer label="Soft draft" onSend={() => true} />
          </MotionProvider>
        </div>
      </section>
      <section>
        <h2>Native reset</h2>
        <form id="composer-reset" className="stage">
          <ChatComposer label="Form draft" name="message" defaultValue="Original" onSend={() => true} />
          <button type="reset">Reset draft</button>
        </form>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ComposerChecks />
  </React.StrictMode>,
);
