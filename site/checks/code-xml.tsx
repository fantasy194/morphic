import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { CodeBlock } from '../../src/code-block';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

declare global {
  interface Window {
    xmlClipboard: string[];
    xmlInjected?: boolean;
  }
}
window.xmlClipboard = [];
if (!new URLSearchParams(window.location.search).has('real')) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: (text: string) => {
        window.xmlClipboard.push(text);
        return Promise.resolve();
      },
    },
  });
}

const xml = `<?xml version="1.0"?>\n<garden name="A &amp; B">\n  <!-- first\n       second -->\n  <note><![CDATA[<img src=x onerror="window.xmlInjected=true">]]></note>\n  <long>${'wide'.repeat(100)}</long>\n</garden>\n`;
const large = '<item key="x">sample &amp; data</item>\n'.repeat(3000);
const plain = 'first\n\nthird\n';
const json = '{\n  "title": "garden",\n  "ready": true\n}';
const mixed = '<root>\r\nfirst\rsecond\n</root>\r\n';

function Checks() {
  const [wrap, setWrap] = React.useState(true);
  const [numbers, setNumbers] = React.useState(true);
  const [big, setBig] = React.useState(false);
  const sizing = { '--mp-code-font-size': '18px', '--mp-code-line-height': 1.4 } as React.CSSProperties;
  return (
    <div style={{ padding: 16, maxWidth: 620 }}>
      <h1>Source viewer</h1>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        <button type="button" onClick={() => setWrap((value) => !value)}>
          Toggle wrap
        </button>
        <button type="button" onClick={() => setNumbers((value) => !value)}>
          Toggle numbers
        </button>
        <button type="button" onClick={() => setBig((value) => !value)}>
          Toggle large source
        </button>
      </div>
      <section aria-label="XML source" style={sizing}>
        <CodeBlock code={big ? large : xml} label="XML" syntax="xml" wrap={wrap} lineNumbers={numbers} />
      </section>
      <section aria-label="JSON source" style={{ marginTop: 16 }}>
        <CodeBlock code={json} label="JSON" syntax="json" lineNumbers />
      </section>
      <section aria-label="Text source" style={{ marginTop: 16 }}>
        <CodeBlock code={plain} label="Text" syntax="text" lineNumbers wrap />
      </section>
      <section aria-label="Mixed line endings" style={{ marginTop: 16 }}>
        <CodeBlock code={mixed} label="XML" syntax="xml" lineNumbers wrap />
      </section>
    </div>
  );
}

const root = document.getElementById('root')!;
const checks = <Checks />;
if (new URLSearchParams(window.location.search).has('hydrate')) {
  root.innerHTML = renderToString(checks);
  root.setAttribute('data-hydration-errors', '0');
  hydrateRoot(root, checks, { onRecoverableError: () => root.setAttribute('data-hydration-errors', '1') });
} else {
  createRoot(root).render(checks);
}
