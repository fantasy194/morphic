import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Navigation } from '../../src/navigation';
import { LiquidTransition } from '../../src/liquid';
import { GooeyTabs } from '../../src/selection';
import { MorphicTimeline, type MorphicTimelineEvent } from '../../src/timeline';
import '../../src/styles.css';
import '../../src/timeline.css';

function Fixture() {
  const [compact, setCompact] = React.useState(false);
  const [active, setActive] = React.useState(1);
  const [accept, setAccept] = React.useState(false);
  const [showUpdate, setShowUpdate] = React.useState(false);
  const [expanded, setExpanded] = React.useState<string[]>([]);
  const events: MorphicTimelineEvent[] = [
    ...(showUpdate ? [{ id: 'new', time: '10:45', title: 'New event' }] : []),
    {
      id: 'review',
      time: '10:30',
      dateTime: '2026-12-12T10:30:00',
      title: 'Review complete',
      status: 'Complete',
      tone: 'success',
      details: 'Confirmed details',
    },
    { id: 'start', time: '09:15', title: 'Preparation started' },
  ];
  return (
    <main
      style={{ width: '100%', maxWidth: 440, boxSizing: 'border-box', display: 'grid', gap: 24, padding: 12 }}
    >
      <Navigation
        label="Workspace"
        orientation="vertical"
        compact={compact}
        value="home"
        items={[
          { value: 'home', href: '#home', label: 'Home', icon: <span>H</span> },
          { value: 'settings', href: '#settings', label: 'Settings', icon: <span>S</span> },
          { value: 'text', href: '#text', label: 'Text only' },
        ]}
        onNavigate={(_, event) => event.preventDefault()}
      />
      <button type="button" onClick={() => setCompact((value) => !value)}>
        Toggle compact
      </button>
      <LiquidTransition
        label="Steps"
        steps={['Details', 'Review', 'Assets', 'Publish']}
        active={active}
        completed={[0, 2]}
        disabledSteps={[3]}
        onStepSelect={(next) => {
          if (accept) setActive(next);
        }}
      />
      <label>
        <input type="checkbox" checked={accept} onChange={(event) => setAccept(event.target.checked)} />{' '}
        Accept step requests
      </label>
      <GooeyTabs
        label="Views"
        orientation="vertical"
        activateOnFocus={false}
        keepMounted
        items={[
          {
            value: 'summary',
            label: 'Summary',
            icon: <span>S</span>,
            content: <input aria-label="Draft" defaultValue="Keep me" />,
          },
          { value: 'disabled', label: 'Disabled', content: 'Unavailable', disabled: true },
          { value: 'history', label: 'History', icon: <span>H</span>, content: 'Previous updates' },
        ]}
      />
      <MorphicTimeline label="Events" events={events} expandedIds={expanded} onExpandedChange={setExpanded} />
      <button type="button" onClick={() => setShowUpdate((value) => !value)}>
        Insert event
      </button>
    </main>
  );
}

document.body.innerHTML = '<div id="navigation-fixture"></div>';
document.body.style.margin = '0';
document.body.style.background = 'var(--mp-bg)';
document.documentElement.dataset.mpTheme = matchMedia('(prefers-color-scheme: dark)').matches
  ? 'dark'
  : 'light';
createRoot(document.getElementById('navigation-fixture')!).render(<Fixture />);
