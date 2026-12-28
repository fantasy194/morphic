import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ContentTransition } from '../../src/content-transition';
import { MotionProvider } from '../../src/motion';
import '../../src/tokens.css';
import '../../src/content-transition.css';

function Fixture() {
  const [view, setView] = useState('a');
  const [requestCount, setRequestCount] = useState(0);
  const [rtl, setRtl] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [reverseOrder, setReverseOrder] = useState(false);
  return (
    <main dir={rtl ? 'rtl' : 'ltr'} style={{ padding: 20 }}>
      <div>
        <button onClick={() => setRequestCount((count) => count + 1)}>Reject request</button>
        <button onClick={() => setView('a')}>View A</button>
        <button onClick={() => setView('b')}>View B</button>
        <button onClick={() => setView('c')}>View C</button>
        <button onClick={() => setReverseOrder((value) => !value)}>Toggle order</button>
        <button onClick={() => setRtl((value) => !value)}>Toggle RTL</button>
        <button onClick={() => setReduced((value) => !value)}>Toggle reduced</button>
        <span data-testid="requests">{requestCount}</span>
      </div>
      <div data-testid="host" style={{ position: 'relative', marginTop: 30, width: 350 }}>
        <MotionProvider reducedMotion={reduced}>
          <ContentTransition
            data-testid="surface"
            viewKey={view}
            order={view === 'c' ? undefined : view === 'a' ? (reverseOrder ? 1 : 0) : reverseOrder ? 0 : 1}
            style={{ display: 'flex', flexDirection: 'column', gap: 12, width: 240 }}
          >
            <label>
              Draft <input data-testid="draft" defaultValue="Keep my draft" />
            </label>
            <div
              data-testid="scroll"
              style={{ overflow: 'auto', width: 220, height: 100, border: '1px solid' }}
            >
              <div style={{ height: 600 }}>Content {view}</div>
            </div>
            <div
              data-testid="popup"
              style={{
                position: 'absolute',
                zIndex: 4,
                top: 10,
                left: 260,
                width: 60,
                height: 24,
                background: 'rebeccapurple',
              }}
            >
              Popup
            </div>
            <div data-testid="fixed" style={{ position: 'fixed', top: 4, right: 4, width: 20, height: 20 }}>
              Fixed
            </div>
          </ContentTransition>
        </MotionProvider>
        <div
          data-testid="competitor"
          style={{
            position: 'absolute',
            zIndex: 3,
            top: 10,
            left: 260,
            width: 60,
            height: 24,
            background: 'gray',
          }}
        >
          Other
        </div>
      </div>
      <div data-testid="below">Below</div>
    </main>
  );
}

document.body.innerHTML = '<div id="content-transition-fixture"></div>';
document.body.style.margin = '0';
createRoot(document.getElementById('content-transition-fixture')!).render(<Fixture />);
