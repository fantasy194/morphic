import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Composer } from '../../src/composer';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

const suggestions = [{ id: 'idea', label: 'Insert idea', text: 'new idea' }];

function Checks() {
  const [enabled, setEnabled] = React.useState(false);
  const [controlled, setControlled] = React.useState('Controlled');
  const [sent, setSent] = React.useState('');
  const [actions, setActions] = React.useState(false);
  const [attachments, setAttachments] = React.useState(0);
  const [voices, setVoices] = React.useState(0);
  const input = React.useRef<HTMLTextAreaElement>(null);
  return (
    <main style={{ maxWidth: 440, padding: 16 }}>
      <h1>Composer configuration</h1>
      <section data-testid="uncontrolled">
        <h2>Native form</h2>
        <form id="draft-form">
          <MotionProvider stiffness={35} damping={1}>
            <Composer
              ref={input}
              label="Draft"
              name="draft"
              defaultValue="Initial draft"
              suggestions={enabled ? suggestions : undefined}
              onAttach={actions ? () => setAttachments((value) => value + 1) : undefined}
              onVoice={actions ? () => setVoices((value) => value + 1) : undefined}
              onSend={(value) => setSent(value)}
            />
          </MotionProvider>
          <button type="reset">Reset draft</button>
        </form>
        <button type="button" onClick={() => setEnabled((value) => !value)}>
          Toggle suggestions
        </button>
        <button type="button" onClick={() => setActions((value) => !value)}>
          Toggle actions
        </button>
        <button type="button" onClick={() => input.current?.focus()}>
          Focus draft by ref
        </button>
        <output data-testid="sent">{sent}</output>
        <output data-testid="actions">
          {attachments} attachments, {voices} voice
        </output>
      </section>
      <section data-testid="controlled">
        <h2>Controlled form</h2>
        <form id="controlled-form">
          <Composer
            label="Controlled draft"
            name="controlled"
            value={controlled}
            onValueChange={setControlled}
            suggestions={enabled ? suggestions : undefined}
            onSend={() => false}
          />
          <button type="reset">Reset controlled</button>
        </form>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Checks />
  </React.StrictMode>,
);
