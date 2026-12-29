import { lazy, StrictMode, Suspense, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionProvider } from '@fantasy194/morphic';
import { cornerStyle } from '../../src/lib/geometry/corners';
import { MorphicCheckbox, SelectionDock, SelectionRail } from '../../src/components/data/table/table-selection';
import '@fantasy194/morphic/styles.css';
import './fixture.css';

const tasks = [
  { id: 'alpha', label: 'Alpha', status: 'Ready' },
  { id: 'bravo', label: 'Bravo', status: 'Active' },
  { id: 'charlie', label: 'Charlie', status: 'Ready' },
  { id: 'delta', label: 'Delta', status: 'Done' },
];
const actions = [
  { id: 'complete', label: 'Mark complete' },
  { id: 'archive', label: 'Archive', destructive: true },
  { id: 'locked', label: 'Disabled', disabled: true },
];
const CheckboxExample = lazy(() => import('../examples/MorphicCheckbox'));

function Verification() {
  const [selected, setSelected] = useState<string[]>(['alpha', 'bravo', 'delta']);
  const [dark, setDark] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [blur, setBlur] = useState(4);
  const [profile, setProfile] = useState(3);
  const [feedback, setFeedback] = useState(1);
  const [rejected, setRejected] = useState(0);
  const [action, setAction] = useState('none');
  const [examples, setExamples] = useState(false);
  const toggle = (id: string, checked: boolean) =>
    setSelected((current) => (checked ? [...current, id] : current.filter((entry) => entry !== id)));
  const header: boolean | 'mixed' =
    selected.length === 0 ? false : selected.length === tasks.length ? true : 'mixed';

  return (
    <MotionProvider reducedMotion={reduced} fusionBlur={blur} superellipse={profile}>
      <main
        data-mp-theme={dark ? 'dark' : 'light'}
        data-mp-reduced={reduced || undefined}
        style={{ ...cornerStyle(profile), '--mp-feedback': feedback } as CSSProperties}
      >
        <h1>Selection surface verification</h1>
        <div className="settings">
          <button onClick={() => setDark(!dark)}>Toggle theme</button>
          <button onClick={() => setReduced(!reduced)}>Toggle reduced motion</button>
          <button onClick={() => setBlur(blur ? 0 : 4)}>Toggle blur</button>
          <button onClick={() => setProfile(profile === 3 ? 5 : 3)}>Toggle corners</button>
          <button onClick={() => setFeedback(feedback ? 0 : 1)}>Toggle feedback</button>
        </div>
        <table className="sample-table" aria-label="Task selection">
          <thead>
            <tr>
              <th>
                <MorphicCheckbox
                  label="Select all"
                  checked={header}
                  onCheckedChange={(next) => setSelected(next ? tasks.map((task) => task.id) : [])}
                />
              </th>
              <th>Task</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task, index) => {
              const checked = selected.includes(task.id);
              const prev = !!tasks[index - 1] && selected.includes(tasks[index - 1].id) && checked;
              const next = !!tasks[index + 1] && selected.includes(tasks[index + 1].id) && checked;
              return (
                <tr
                  key={task.id}
                  className="mp-data-row"
                  data-row={task.id}
                  data-selected={checked ? '' : undefined}
                  data-join-prev={prev ? '' : undefined}
                  data-join-next={next ? '' : undefined}
                >
                  <td className="mp-data-selection">
                    <SelectionRail selected={checked} joinPrev={prev} joinNext={next} />
                    <MorphicCheckbox
                      label={`Select ${task.label}`}
                      checked={checked}
                      onCheckedChange={(value) => toggle(task.id, value)}
                      name="task"
                      value={task.id}
                    />
                  </td>
                  <td>{task.label}</td>
                  <td>{task.status}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="sample-footer">
          <SelectionDock
            count={selected.length}
            actions={actions}
            onAction={setAction}
            onClear={() => setSelected([])}
          />
        </div>
        <output data-testid="selection">{selected.join(',')}</output>
        <output data-testid="action">{action}</output>
        <div>
          <MorphicCheckbox
            label="Rejected mixed state"
            checked="mixed"
            onCheckedChange={() => setRejected((value) => value + 1)}
          />
          <MorphicCheckbox
            label="Rejected unchecked state"
            checked={false}
            onCheckedChange={() => setRejected((value) => value + 1)}
          />
          <MorphicCheckbox
            label="Disabled checkbox"
            checked={false}
            disabled
            onCheckedChange={() => setRejected((value) => value + 1)}
          />
          <output data-testid="rejected">{rejected}</output>
        </div>
        <MotionProvider reducedMotion>
          <MorphicCheckbox label="Standalone reduced motion" checked={false} onCheckedChange={() => {}} />
        </MotionProvider>
        <button type="button" onClick={() => setExamples((open) => !open)}>
          Show public examples
        </button>
        {examples && (
          <section aria-label="Public examples">
            <Suspense fallback={<span>Loading examples…</span>}>
              <CheckboxExample />
              <CheckboxExample locale="zh" />
            </Suspense>
          </section>
        )}
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Verification />
  </StrictMode>,
);
