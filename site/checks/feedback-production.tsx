import { useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Badge, BadgeAnchor } from '../../src/badge';
import { MotionProvider } from '../../src/motion';
import { Skeleton, SkeletonGroup } from '../../src/skeleton';
import { ToastViewport, type ToastDismissReason, type ToastItem } from '../../src/toast';
import '@fantasy194/morphic/styles.css';
import '../../src/badge.css';
import '../../src/skeleton.css';
import '../../src/toast.css';

function Fixture() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [items, setItems] = useState<ToastItem[]>([]);
  const [events, setEvents] = useState('');
  const [refuse, setRefuse] = useState(false);
  const [actions, setActions] = useState(0);
  const [anchorClicks, setAnchorClicks] = useState(0);
  const next = useRef(0);
  const add = (kind: 'timed' | 'persistent' | 'action' | 'urgent') => {
    const id = `${kind}-${++next.current}`;
    const item: ToastItem = {
      id,
      title: kind === 'urgent' ? 'Attention needed' : `${kind} message`,
      description: `Detail ${id}`,
      tone: kind === 'urgent' ? 'danger' : 'neutral',
      priority: kind === 'urgent' ? 'assertive' : 'polite',
      duration: kind === 'timed' ? 1000 : 0,
      action:
        kind === 'action'
          ? { label: 'Apply action', onClick: () => setActions((n) => n + 1), dismissOnAction: true }
          : undefined,
    };
    setItems((value) => [...value, item]);
  };
  const dismiss = (id: string, reason: ToastDismissReason) => {
    setEvents((value) => `${value}${value ? ',' : ''}${id}:${reason}`);
    if (!refuse) setItems((value) => value.filter((item) => item.id !== id));
  };
  return (
    <main data-mp-theme={theme} data-mp-palette="teal">
      <h1>Feedback components</h1>
      <section aria-label="Badge samples">
        <Badge tone="success" dot>
          Ready
        </Badge>
        <Badge tone="accent">Active</Badge>
        <Badge tone="warning">Review</Badge>
        <Badge tone="danger">Unavailable</Badge>
        <Badge data-testid="count" count={125} maxCount={99} />
        <Badge data-testid="zero" count={0} />
        <BadgeAnchor badge={<Badge count={3} />}>
          <button type="button" onClick={() => setAnchorClicks((n) => n + 1)}>
            Inbox
          </button>
        </BadgeAnchor>
        <output data-testid="anchor-clicks">{anchorClicks}</output>
      </section>
      <section aria-label="Skeleton samples">
        <SkeletonGroup className="sample" label="Loading cards">
          <Skeleton shape="circle" />
          <Skeleton />
          <Skeleton shape="rect" />
        </SkeletonGroup>
        <MotionProvider reducedMotion>
          <Skeleton data-testid="reduced-skeleton" />
        </MotionProvider>
      </section>
      <section aria-label="Toast controls">
        <button type="button" onClick={() => add('timed')}>
          Add timed
        </button>
        <button type="button" onClick={() => add('persistent')}>
          Add persistent
        </button>
        <button type="button" onClick={() => add('action')}>
          Add action
        </button>
        <button type="button" onClick={() => add('urgent')}>
          Add urgent
        </button>
        <button type="button" onClick={() => setRefuse((value) => !value)}>
          Toggle refusal
        </button>
        <button type="button" onClick={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}>
          Toggle theme
        </button>
        <output data-testid="events">{events}</output>
        <output data-testid="actions">{actions}</output>
      </section>
      <ToastViewport items={items} onDismiss={dismiss} />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Fixture />);
