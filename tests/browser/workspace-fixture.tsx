import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ScrollArea,
  ScrollEdges,
  SplitPane,
  MotionProvider,
  usePageActivity,
  RefreshControl,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

function Fixture() {
  const [rows, setRows] = useState(12);
  const [tallHeader, setTallHeader] = useState(false);
  const [open, setOpen] = useState(true);
  const [accepted, setAccepted] = useState(50);
  const [proposal, setProposal] = useState(40);
  const [nativeView, setNativeView] = useState<HTMLDivElement | null>(null);
  const [nativeHeader, setNativeHeader] = useState<HTMLTableSectionElement | null>(null);
  const [nativeFooter, setNativeFooter] = useState<HTMLTableSectionElement | null>(null);
  const [nativeTall, setNativeTall] = useState(false);
  const [nativeMounted, setNativeMounted] = useState(true);
  const [nativeRtl, setNativeRtl] = useState(false);
  const [nestedHeader, setNestedHeader] = useState<HTMLDivElement | null>(null);
  const [retainedOpen, setRetainedOpen] = useState(true);
  const [animatedOpen, setAnimatedOpen] = useState(true);
  const [animatedMounted, setAnimatedMounted] = useState(true);
  const [initialOpen, setInitialOpen] = useState(false);
  const [quietOpen, setQuietOpen] = useState(true);
  const [edgeClicks, setEdgeClicks] = useState(0);
  return (
    <main style={{ display: 'grid', gap: 12, padding: 12, color: 'var(--mp-text)' }}>
      <div>
        <button onClick={() => setRows(1)}>Short content</button>
        <button onClick={() => setRows(12)}>Long content</button>
        <button onClick={() => setTallHeader((value) => !value)}>Resize header</button>
        <button onClick={() => setOpen((value) => !value)}>Toggle detail</button>
        <button onClick={() => setNativeTall((value) => !value)}>Resize native header</button>
        <button onClick={() => setNativeMounted((value) => !value)}>Toggle native viewport</button>
        <button onClick={() => setNativeRtl((value) => !value)}>Toggle native direction</button>
        <button
          aria-expanded={retainedOpen}
          aria-controls="retained-detail"
          onClick={() => setRetainedOpen((value) => !value)}
        >
          Toggle retained detail
        </button>
        <button
          aria-expanded={animatedOpen}
          aria-controls="animated-detail"
          onClick={() => setAnimatedOpen((value) => !value)}
        >
          Toggle animated detail
        </button>
        <button onClick={() => setAnimatedMounted((value) => !value)}>Toggle mounted detail</button>
        <button onClick={() => setInitialOpen((value) => !value)}>Toggle initially closed detail</button>
        <button onClick={() => setQuietOpen((value) => !value)}>Toggle quiet detail</button>
      </div>
      <ScrollArea
        data-testid="vertical-scroll"
        label="Work list"
        style={{ width: 340, height: 200, border: '1px solid var(--mp-line)' }}
        header={
          <div data-testid="header" style={{ height: tallHeader ? 50 : 30 }}>
            Pinned header
          </div>
        }
        footer={
          <div data-testid="footer" style={{ height: 30 }}>
            Pinned footer
          </div>
        }
      >
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} style={{ height: 30 }}>
            Row {index + 1}
          </div>
        ))}
      </ScrollArea>
      <div
        data-testid="native-frame"
        dir={nativeRtl ? 'rtl' : 'ltr'}
        style={{
          position: 'relative',
          width: 340,
          padding: '10px 14px',
          border: '4px solid var(--mp-line)',
          boxSizing: 'border-box',
        }}
      >
        {nativeMounted && (
          <div
            ref={setNativeView}
            data-testid="native-viewport"
            role="region"
            aria-label="Native table"
            tabIndex={0}
            style={{
              height: 170,
              overflow: 'auto',
              border: '3px solid var(--mp-line)',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ height: 45 }}>Before table</div>
            <table style={{ width: 520, borderSpacing: 0 }}>
              <thead
                ref={setNativeHeader}
                data-testid="native-header"
                style={{ position: 'sticky', top: 0, background: 'var(--mp-panel)' }}
              >
                <tr>
                  <th style={{ height: nativeTall ? 58 : 28 }}>Column</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 12 }, (_, index) => (
                  <tr key={index}>
                    <td style={{ height: 28 }}>Entry {index + 1}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot
                ref={setNativeFooter}
                data-testid="native-footer"
                style={{ position: 'sticky', bottom: 0, background: 'var(--mp-panel)' }}
              >
                <tr>
                  <td style={{ height: 26 }}>Table footer</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <ScrollEdges
          viewport={nativeView}
          stickyHeader={nativeHeader}
          stickyFooter={nativeFooter}
          orientation="both"
        />
      </div>
      <ScrollArea
        label="Nested sticky"
        data-testid="nested-scroll"
        stickyHeader={nestedHeader}
        style={{ width: 320, height: 150 }}
      >
        <div style={{ height: 35 }}>Lead</div>
        <div
          ref={setNestedHeader}
          data-testid="nested-header"
          style={{ position: 'sticky', top: 0, height: 32, background: 'var(--mp-panel)' }}
        >
          Inner header
        </div>
        <div style={{ height: 300 }}>Long content</div>
      </ScrollArea>
      <ScrollArea
        data-testid="rtl-scroll"
        label="RTL canvas"
        orientation="both"
        dir="rtl"
        style={{ width: 320, height: 120, border: '1px solid var(--mp-line)' }}
      >
        <div style={{ width: 800, height: 260 }}>Canvas</div>
      </ScrollArea>
      <SplitPane
        data-testid="split"
        label="Tasks"
        primary={<div>Task list</div>}
        secondary={open ? <div>Task detail</div> : null}
        defaultSize={50}
        minSize={20}
        maxSize={80}
        style={{ width: 600, height: 100, border: '1px solid var(--mp-line)' }}
      />
      <SplitPane
        data-testid="controlled"
        label="Accepted"
        primary={<div>Accepted primary</div>}
        secondary={<div>Accepted secondary</div>}
        size={accepted}
        onSizeChange={setAccepted}
        minSize={20}
        maxSize={80}
        style={{ width: 600, height: 100 }}
      />
      <SplitPane
        data-testid="retained-split"
        label="Retained primary"
        primary={<span>Primary content</span>}
        secondary={<RetainedDetail />}
        secondaryOpen={retainedOpen}
        secondaryProps={{ id: 'retained-detail' }}
        style={{ width: 420, height: 80 }}
      />
      <MotionProvider stiffness={48} damping={1}>
        <SplitPane
          data-testid="animated-split"
          label="Animated primary"
          primary={<span>Primary</span>}
          secondary={animatedMounted ? <AnimatedDetail /> : null}
          secondaryOpen={animatedOpen}
          secondaryProps={{ id: 'animated-detail' }}
          style={{ width: 500, height: 150 }}
        />
        <SplitPane
          data-testid="animated-vertical"
          label="Animated upper"
          orientation="vertical"
          primary={<span>Upper</span>}
          secondary={<span>Lower</span>}
          secondaryOpen={animatedOpen}
          secondaryProps={{ id: 'animated-vertical-detail' }}
          style={{ width: 320, height: 220 }}
        />
        <SplitPane
          data-testid="animated-rtl"
          label="Animated RTL"
          dir="rtl"
          primary={<span>Start</span>}
          secondary={<span>End</span>}
          secondaryOpen={animatedOpen}
          secondaryProps={{ id: 'animated-rtl-detail' }}
          style={{ width: 320, height: 100 }}
        />
        <SplitPane
          data-testid="initially-closed"
          label="Initially closed primary"
          primary={<span>Primary</span>}
          secondary={<input aria-label="Initially closed draft" />}
          secondaryOpen={initialOpen}
          secondaryProps={{ id: 'initially-closed-detail' }}
          style={{ width: 420, height: 100 }}
        />
      </MotionProvider>
      <ScrollArea data-testid="clickable-edge" label="Edge actions" style={{ width: 260, height: 80 }}>
        <div style={{ height: 56 }}>Before the action</div>
        <button
          data-testid="edge-action"
          style={{ height: 24 }}
          onClick={() => setEdgeClicks((value) => value + 1)}
        >
          Edge action
        </button>
        <div style={{ height: 120 }}>More content</div>
      </ScrollArea>
      <output data-testid="edge-clicks">{edgeClicks}</output>
      <SplitPane
        data-testid="rejected"
        label="Rejected"
        primary={<div>Rejected primary</div>}
        secondary={<div>Rejected secondary</div>}
        size={40}
        onSizeChange={setProposal}
        style={{ width: 400, height: 70 }}
      />
      <output data-testid="proposal">{proposal}</output>
      <SplitPane
        data-testid="stack"
        label="Top pane"
        orientation="vertical"
        primary={<div>Top pane</div>}
        secondary={<div>Bottom pane</div>}
        style={{ width: 320, height: 200 }}
      />
      <SplitPane
        data-testid="rtl-split"
        label="RTL pane"
        dir="rtl"
        primary={<div>Start pane</div>}
        secondary={<div>End pane</div>}
        style={{ width: 320, height: 70 }}
      />
      <SplitPane
        data-testid="collapsible"
        label="Collapsible pane"
        primary={<button>Primary action</button>}
        secondary={<button>Secondary action</button>}
        defaultSize={45}
        minSize={0}
        maxSize={100}
        style={{ width: 320, height: 70 }}
      />
      <MotionProvider reducedMotion>
        <ScrollArea label="Quiet list" data-testid="quiet-scroll" style={{ width: 320, height: 60 }}>
          <div style={{ height: 120 }}>A longer list</div>
        </ScrollArea>
        <SplitPane
          data-testid="quiet-split"
          label="Quiet pane"
          primary="First"
          secondary="Second"
          secondaryOpen={quietOpen}
          secondaryProps={{ id: 'quiet-detail' }}
          style={{ width: 320, height: 60 }}
        />
      </MotionProvider>
    </main>
  );
}

function RetainedDetail() {
  const [value, setValue] = useState('');
  return (
    <input aria-label="Retained draft" value={value} onChange={(event) => setValue(event.target.value)} />
  );
}

function AnimatedDetail() {
  const [draft, setDraft] = useState('');
  const [refreshes, setRefreshes] = useState(0);
  const active = usePageActivity();
  return (
    <div data-testid="animated-content">
      <input aria-label="Animated draft" value={draft} onChange={(event) => setDraft(event.target.value)} />
      <output data-testid="detail-activity">{active ? 'active' : 'inactive'}</output>
      <RefreshControl data-testid="detail-refresh" onRefresh={() => setRefreshes((value) => value + 1)} />
      <output data-testid="detail-refreshes">{refreshes}</output>
    </div>
  );
}

const root = createRoot(document.getElementById('workspace-test')!);
const locale = new URLSearchParams(window.location.search).get('examples');
if (locale === 'contours') {
  const { Accordion, Button, FilterChips, Icon, Input, Surface } = await import('@fantasy194/morphic');
  root.render(
    <main style={{ display: 'grid', gap: 16, padding: 16, width: 360 }}>
      <Input label="Reference" />
      <Button variant="secondary">Replay</Button>
      <Button variant="outline" size="compact">
        Choose
      </Button>
      <Button variant="secondary" iconLabel="Add">
        <Icon name="plus" />
      </Button>
      <FilterChips label="Topics" items={[{ value: 'design', label: 'Design' }]} />
      <Surface style={{ padding: 14 }}>Panel</Surface>
      <Accordion items={[{ value: 'a', title: 'Details', content: 'Notes' }]} />
      <Surface bordered={false}>Plain</Surface>
      <Surface className="mp:border-0">Removed</Surface>
      <Surface style={{ border: '3px dashed blue' }}>Custom</Surface>
      <Button variant="outline" style={{ borderRadius: 0 }}>
        Square
      </Button>
    </main>,
  );
} else if (locale) {
  const [{ default: ScrollExample }, { default: SplitExample }, { default: NativeExample }] =
    await Promise.all([
      import('../../site/examples/ScrollArea'),
      import('../../site/examples/SplitPane'),
      import('../../site/examples/ScrollAreaNative'),
    ]);
  root.render(
    <main style={{ display: 'grid', gap: 20, padding: 12 }}>
      <ScrollExample locale={locale} />
      <NativeExample locale={locale} />
      <SplitExample locale={locale} />
    </main>,
  );
} else root.render(<Fixture />);
