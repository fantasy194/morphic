import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Menu } from '../../src/menu.js';
import { LiquidMenu } from '../../src/overlays.js';
import { MorphicContextMenu } from '../../src/table-parts.js';
import { MotionProvider } from '../../src/motion.js';
import '../../src/styles.css';

function App() {
  const region = React.useRef<HTMLDivElement>(null);
  const [events, setEvents] = React.useState<string[]>([]);
  const [enabled, setEnabled] = React.useState(false);
  const send = (name: string) => setEvents((current) => [...current, name]);
  return (
    <MotionProvider reducedMotion>
      <main style={{ display: 'grid', gap: 28, padding: 32 }}>
        <section aria-label="Quick">
          <Menu
            label="Quick actions"
            items={[
              { value: 'note', label: 'Note' },
              { value: 'link', label: 'Link' },
              { value: 'image', label: 'Image', disabled: !enabled },
            ]}
            onSelect={send}
          />
          <button type="button" onClick={() => setEnabled(true)}>
            Enable image
          </button>
        </section>
        <section aria-label="Danger">
          <Menu
            label="Project actions"
            items={[
              { value: 'view', label: 'View' },
              { value: 'remove', label: 'Remove', destructive: true },
              { value: 'locked', label: 'Locked', disabled: true },
            ]}
            onSelect={send}
          />
        </section>
        <div ref={region} data-testid="region" tabIndex={0} style={{ width: 280, padding: 20 }}>
          Item area
          <Menu
            contextual
            contextTargetRef={region}
            label="Region actions"
            items={[
              { value: 'region-copy', label: 'Copy', icon: <span>Decorative icon</span> },
              { value: 'region-delete', label: 'Delete', destructive: true },
            ]}
            onSelect={send}
          />
        </div>
        <table>
          <tbody>
            <tr tabIndex={0} data-testid="row">
              <td>Example task</td>
              <td>
                <Menu
                  contextual
                  label="Row actions"
                  items={[
                    { value: 'row-edit', label: 'Edit' },
                    { value: 'row-lock', label: 'Lock' },
                  ]}
                  onSelect={send}
                />
              </td>
            </tr>
          </tbody>
        </table>
        <section aria-label="Compatibility">
          <LiquidMenu label="Old quick" items={[{ value: 'legacy', label: 'Legacy' }]} onSelect={send} />
          <MorphicContextMenu
            label="Old row"
            actions={[{ id: 'old-row', label: 'Old row action' }]}
            onAction={send}
          />
        </section>
        <output data-testid="events">{events.join(',')}</output>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
