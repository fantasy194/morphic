import { createRoot } from 'react-dom/client';
import {
  Button,
  Icon,
  MorphingPopover,
  MotionProvider,
  type MorphingPopoverProps,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import type { CSSProperties } from 'react';

const query = new URLSearchParams(location.search);
const side = query.get('side') || 'right';
const align = query.get('align') || 'start';
const widthSetting = query.get('width');
const width =
  widthSetting === 'trigger' || widthSetting === 'content'
    ? widthSetting
    : widthSetting === 'default'
      ? undefined
      : 268;
const theme = query.has('dark') ? 'dark' : 'light';
const settings = {
  '--mp-floating': theme === 'dark' ? '#24212c' : '#ffffff',
  '--mp-floating-border': theme === 'dark' ? '#a38cff' : '#7048cb',
  '--mp-text': theme === 'dark' ? '#ffffff' : '#20202a',
} as CSSProperties;

function Fixture() {
  return (
    <MotionProvider>
      <main data-mp-theme={theme} dir={query.has('rtl') ? 'rtl' : 'ltr'} style={settings}>
        <div
          className="anchor"
          style={{ left: Number(query.get('left') ?? 300), top: Number(query.get('top') ?? 280) }}
        >
          <MorphingPopover
            trigger={<Icon name="ellipsis" size={20} />}
            triggerLabel="Open side panel"
            triggerSize={34}
            title="Side panel"
            side={side as MorphingPopoverProps['side']}
            align={align as MorphingPopoverProps['align']}
            gap={Number(query.get('gap') ?? 0)}
            width={width}
            minWidth={query.has('min') ? Number(query.get('min')) : undefined}
            defaultOpen={query.has('open')}
          >
            <p>Panel content can be read with the keyboard.</p>
            {query.has('long') && <div style={{ height: 260 }}>Additional panel content</div>}
            <Button>Panel action</Button>
          </MorphingPopover>
        </div>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Fixture />);
