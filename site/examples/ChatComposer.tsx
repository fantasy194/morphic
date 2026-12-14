import { useState } from 'react';
import { ChatComposer } from '@fantasy194/morphic';

export default function Example() {
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<string[]>([]);
  return (
    <div style={{ width: '100%', maxWidth: 430, display: 'grid', gap: 12 }}>
      <div role="log" aria-live="polite" aria-label="Local messages" style={{ display: 'grid', gap: 6 }}>
        {messages.map((message, index) => (
          <div
            key={index}
            style={{
              justifySelf: 'end',
              maxWidth: '90%',
              padding: '10px 14px',
              borderRadius: 16,
              background: 'var(--mp-soft)',
              overflowWrap: 'anywhere',
              whiteSpace: 'pre-wrap',
            }}
          >
            {message}
          </div>
        ))}
      </div>
      <ChatComposer
        label="Message"
        value={draft}
        onValueChange={setDraft}
        onSend={(message) => {
          setMessages((current) => [...current, message]);
        }}
        onAttach={() => setDraft((current) => `${current}${current ? ' ' : ''}Explore a new idea`)}
        attachLabel="Add suggested prompt"
        placeholder="Write a message…"
      />
      <small style={{ color: 'var(--mp-muted)', lineHeight: 1.4 }}>
        Messages stay in this example. Enter sends, Shift+Enter adds a line.
      </small>
    </div>
  );
}
