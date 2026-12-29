import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Tooltip } from '@fantasy194/morphic';
import TooltipPreview from '../examples/TooltipPreview';
import TooltipCursor from '../examples/TooltipCursor';
import '@fantasy194/morphic/styles.css';

function Checks() {
  const [moves, setMoves] = React.useState(0);
  const [follow, setFollow] = React.useState(true);
  return (
    <main style={{ padding: 24 }}>
      <div style={{ margin: '150px 0 0 120px' }}>
        <Tooltip followCursor={follow} delay={0} content="A hint that follows the pointer" side="top">
          <button
            data-testid="cursor-target"
            onPointerMove={() => setMoves((count) => count + 1)}
            style={{ width: 240, height: 90 }}
          >
            Track pointer
          </button>
        </Tooltip>
        <output data-testid="pointer-moves">{moves}</output>
        <button onClick={() => setFollow((current) => !current)}>Toggle following</button>
      </div>
      <div dir="rtl">
        <Tooltip followCursor delay={0} align="start" side="bottom" content="معلومات إضافية عن العنصر">
          <button
            data-testid="rtl-target"
            style={{ position: 'fixed', right: 8, bottom: 8, width: 100, height: 44 }}
          >
            تفاصيل
          </button>
        </Tooltip>
      </div>
      <Tooltip followCursor delay={300} content="Delayed hint">
        <button data-testid="delayed-target">Delayed target</button>
      </Tooltip>
      <Tooltip delay={80} content="Outer hint">
        <div data-testid="outer-target" tabIndex={0} style={{ padding: 16 }}>
          Outer target
          <Tooltip delay={80} content="Inner hint">
            <span data-testid="inner-target" tabIndex={0} style={{ display: 'inline-block', padding: 12 }}>
              Inner target
            </span>
          </Tooltip>
        </div>
      </Tooltip>
      <section aria-label="Preview example" style={{ marginTop: 80 }}>
        <TooltipPreview />
      </section>
      <section aria-label="Cursor example" style={{ marginTop: 30 }}>
        <TooltipCursor />
      </section>
    </main>
  );
}
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Checks />
  </React.StrictMode>,
);
