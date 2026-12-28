import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { MotionProvider } from '../../src/motion';
import { MorphicTimeline, type MorphicTimelineEvent } from '../../src/timeline';
import '../../src/tokens.css';
import '../../src/timeline.css';

function Fixture() {
  const [added, setAdded] = React.useState(false);
  const [long, setLong] = React.useState(false);
  const [tail, setTail] = React.useState(false);
  const [reduced, setReduced] = React.useState(false);
  const [expanded, setExpanded] = React.useState<string[]>([]);
  const events: MorphicTimelineEvent[] = [
    ...(added
      ? [
          {
            id: 'new',
            time: '10:45',
            title: 'New note',
            description: long
              ? 'A longer update that wraps across several lines to check how the event adapts when its content changes while it is visible.'
              : 'A new review note.',
            details: 'More about the note.',
          },
        ]
      : []),
    {
      id: 'review',
      time: '10:30',
      title: 'Review complete',
      status: 'Complete',
      tone: 'success',
      details: (
        <label>
          Retained draft <input aria-label="Retained draft" defaultValue="Keep me" />
        </label>
      ),
    },
    { id: 'start', time: '09:15', title: 'Started', description: 'Preparation began.' },
    ...(tail ? [{ id: 'older', time: '08:00', title: 'Older event' }] : []),
  ];
  return (
    <main style={{ padding: 12, maxWidth: 400 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button onClick={() => setAdded((value) => !value)}>Toggle new event</button>
        <button onClick={() => setLong((value) => !value)}>Toggle long note</button>
        <button onClick={() => setTail((value) => !value)}>Toggle older event</button>
        <button onClick={() => setReduced((value) => !value)}>Toggle reduced</button>
      </div>
      <MotionProvider stiffness={140} damping={0.9} reducedMotion={reduced}>
        <div data-testid="anchor" style={{ height: 320, display: 'flex', alignItems: 'flex-end' }}>
          <MorphicTimeline
            data-testid="timeline"
            style={{ width: '100%' }}
            label="Events"
            events={events}
            expandedIds={expanded}
            onExpandedChange={setExpanded}
          />
        </div>
      </MotionProvider>
    </main>
  );
}

document.documentElement.dataset.mpTheme = matchMedia('(prefers-color-scheme: dark)').matches
  ? 'dark'
  : 'light';
createRoot(document.getElementById('root')!).render(<Fixture />);
