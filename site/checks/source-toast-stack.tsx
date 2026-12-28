import { StrictMode, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SourceToast } from '../../src/source-toast';
import { MotionProvider } from '../../src/motion';
import type { ToastDismissReason, ToastItem } from '../../src/toast';
import '@fantasy194/morphic/styles.css';

function Fixture() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const [refuse, setRefuse] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [sourceAction, setSourceAction] = useState(false);
  const [insideDialog, setInsideDialog] = useState(false);
  const sourceSequence = useRef(0);
  const [edge, setEdge] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [events, setEvents] = useState('');
  const [actions, setActions] = useState(0);
  const push = (id: string, duration = 0) =>
    setItems((current) =>
      current.some((item) => item.id === id)
        ? current
        : [
            ...current,
            {
              id,
              title: `${id} message`,
              description: `Detail ${id}`,
              duration,
              tone: id === 'second' ? 'warning' : 'neutral',
              priority: id === 'second' ? 'assertive' : 'polite',
              action:
                id === 'first'
                  ? {
                      label: 'Undo first',
                      dismissOnAction: true,
                      onClick: () => setActions((count) => count + 1),
                    }
                  : undefined,
            },
          ],
    );
  const dismiss = (id: string, reason: ToastDismissReason) => {
    setEvents((current) => `${current}${current ? ',' : ''}${id}:${reason}`);
    if (!refuse) setItems((current) => current.filter((item) => item.id !== id));
  };
  return (
    <MotionProvider reducedMotion={reduced}>
      <main>
        <h1>Source toast stack</h1>
        <div className="controls">
          <button type="button" onClick={() => push('first')}>
            Add first
          </button>
          <button type="button" onClick={() => push('second')}>
            Add second
          </button>
          <button type="button" onClick={() => push('third')}>
            Add third
          </button>
          <button type="button" onClick={() => push('timed', 1000)}>
            Add timed
          </button>
          <button type="button" onClick={() => push('timed2', 1000)}>
            Add timed two
          </button>
          <button type="button" onClick={() => setRefuse((value) => !value)}>
            Toggle refusal
          </button>
          <button type="button" onClick={() => setFallback((value) => !value)}>
            Toggle batch fallback
          </button>
          <button type="button" onClick={() => setSourceAction((value) => !value)}>
            Toggle source action
          </button>
          <button type="button" onClick={() => setInsideDialog((value) => !value)}>
            Toggle dialog context
          </button>
          <button type="button" onClick={() => setEdge((value) => !value)}>
            Toggle edge
          </button>
          <button type="button" onClick={() => setReduced((value) => !value)}>
            Toggle reduced motion
          </button>
          <button
            type="button"
            onClick={() => {
              document.documentElement.dataset.mpTheme =
                document.documentElement.dataset.mpTheme === 'dark' ? 'light' : 'dark';
            }}
          >
            Toggle theme
          </button>
        </div>
        <output data-testid="events">{events}</output>
        <output data-testid="actions">{actions}</output>
        <output data-testid="count">{items.length}</output>
        <div
          className="stage"
          data-edge={edge ? '' : undefined}
          role={insideDialog ? 'dialog' : undefined}
          aria-label={insideDialog ? 'Notification dialog' : undefined}
        >
          <SourceToast
            items={items}
            onDismiss={dismiss}
            onDismissAll={
              fallback
                ? undefined
                : (ids) => {
                    setEvents((current) => `${current}${current ? ',' : ''}all:${ids.length}`);
                    if (!refuse) setItems((current) => current.filter((item) => !ids.includes(item.id)));
                  }
            }
            label="Source messages"
            onSourcePress={sourceAction ? () => push(`source-${++sourceSequence.current}`) : undefined}
            sourceLabel={sourceAction ? 'Add source reminder' : 'Notification source'}
            dismissAllLabel="Dismiss all notifications"
            maxVisible={2}
          />
        </div>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Fixture />
  </StrictMode>,
);
