import { createRoot } from 'react-dom/client';
import { useEffect, useState, type CSSProperties } from 'react';
import { Dialog, LiquidMenu, MorphingPopover, MotionProvider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

const dark = new URLSearchParams(location.search).has('dark');
const exponent = Number(new URLSearchParams(location.search).get('shape')) || 3;
const theme = {
  '--mp-floating': dark ? '#24212c' : '#ffffff',
  '--mp-floating-border': dark ? '#a38cff' : '#7048cb',
  '--mp-text': dark ? '#ffffff' : '#20202a',
} as CSSProperties;

function Fixture() {
  const [shape, setShape] = useState(exponent);
  useEffect(() => {
    const update = (event: Event) => setShape((event as CustomEvent<number>).detail);
    window.addEventListener('flow-test-shape', update);
    return () => window.removeEventListener('flow-test-shape', update);
  }, []);
  return (
    <MotionProvider superellipse={shape}>
      <main style={theme} data-mp-theme={dark ? 'dark' : 'light'}>
        <div className="case circle">
          <MorphingPopover trigger="◉" triggerLabel="Circle trigger" title="Circle panel">
            Panel content
          </MorphingPopover>
        </div>
        <div className="case wide">
          <MorphingPopover trigger="Wide trigger" title="Wide panel" width={120} side="bottom">
            Panel content
          </MorphingPopover>
        </div>
        <div className="case detached">
          <MorphingPopover trigger="Detached trigger" title="Detached panel" gap={14}>
            Panel content
          </MorphingPopover>
        </div>
        <div className="case matched">
          <MorphingPopover trigger="Matched trigger" title="Matched panel" width="trigger">
            Panel content
          </MorphingPopover>
        </div>
        <div className="extras">
          <LiquidMenu
            label="Regular menu"
            items={Array.from({ length: 5 }, (_, i) => ({ value: String(i), label: `Action ${i}` }))}
          />
          <Dialog trigger="Open dialog" title="Dialog panel">
            Dialog content
          </Dialog>
        </div>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Fixture />);
