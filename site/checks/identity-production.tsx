import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Avatar } from '../../src/avatar';
import { CodeBlock } from '../../src/code-block';
import { RollingNumber } from '../../src/rolling-number';
import { MotionProvider } from '../../src/motion';
import AvatarExample from '../examples/Avatar';
import CurrencyNumberExample from '../examples/CurrencyNumber';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

declare global {
  interface Window {
    identityCopied: string[];
    oldIdentityImage?: HTMLImageElement | null;
  }
}

window.identityCopied = [];
Object.defineProperty(navigator, 'clipboard', {
  configurable: true,
  value: {
    writeText: (text: string) => {
      window.identityCopied.push(text);
      return Promise.resolve();
    },
  },
});

const json = `{\n  "quoted": "A \\\"quote\\\" and <img src=x onerror=alert(1)>",\n  "amount": -12.5e+2,\n  "ready": true,\n  "none": null\n}`;

function Checks() {
  const [identity, setIdentity] = React.useState<{ name: string; src?: string }>({ name: 'Alder' });
  const [amount, setAmount] = React.useState(1280.5);
  const change = (name: string, src?: string) => {
    window.oldIdentityImage = document.querySelector<HTMLImageElement>('[data-current-avatar] img');
    setIdentity({ name, src });
  };
  return (
    <MotionProvider>
      <main
        style={{
          padding: 16,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          gap: 20,
          maxWidth: 620,
        }}
      >
        <h1>Identity and text</h1>
        <section aria-label="Identity" style={{ display: 'grid', gap: 12 }}>
          <div data-current-avatar>
            <Avatar
              name={identity.name}
              src={identity.src}
              label={identity.name}
              secondary="Creative team"
              trailing={<button type="button">Details</button>}
            />
          </div>
          <Avatar name="Sky" />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" onClick={() => change('Alder', '/checks/identity-a.svg')}>
              Use A
            </button>
            <button type="button" onClick={() => change('Birch', '/checks/identity-b.svg')}>
              Use B
            </button>
            <button type="button" onClick={() => change('Cedar', '/checks/identity-broken.svg')}>
              Use broken
            </button>
            <button type="button" onClick={() => change('Dawn')}>
              Remove image
            </button>
          </div>
        </section>
        <section aria-label="JSON source">
          <CodeBlock code={json} label="JSON" syntax="json" />
        </section>
        <section aria-label="Plain text">
          <CodeBlock code={json} label="Plain" syntax="text" />
        </section>
        <section aria-label="Currency">
          <RollingNumber
            value={amount}
            locale="en-US"
            format={{ style: 'currency', currency: 'USD', currencyDisplay: 'code' }}
          />
          <button type="button" onClick={() => setAmount((value) => value + 25)}>
            Increase
          </button>
        </section>
        <section aria-label="Currency example">
          <CurrencyNumberExample />
        </section>
        <section aria-label="货币示例" lang="zh-CN">
          <CurrencyNumberExample locale="zh-CN" />
        </section>
        <section aria-label="Image preview">
          <AvatarExample />
        </section>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
