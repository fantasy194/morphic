import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionProvider, Select } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import Audio from '../examples/Select';

const options = Array.from({ length: 40 }, (_, index) => ({
  value: String(index),
  label: `Option ${index}`,
  disabled: index === 1,
}));
const params = new URLSearchParams(window.location.search);
document.documentElement.dataset.mpTheme = params.get('theme') || 'light';

function Checks() {
  const [last, setLast] = useState('');
  return (
    <MotionProvider
      stiffness={Number(params.get('spring')) || undefined}
      fusionBlur={params.has('blur') ? Number(params.get('blur')) : undefined}
    >
      <main>
        <Audio />
        <section>
          <Select label="Locked choice" value="0" onValueChange={setLast} items={options.slice(0, 4)} />
          <output aria-label="Proposed option">{last}</output>
          <Select label="Destination" items={options} defaultValue="0" />
          <Select
            label="Very long"
            items={[
              {
                label: 'An option with a very long label that does not fit the available width',
                value: 'wide',
              },
            ]}
            defaultValue="wide"
          />
          <Select label="Choose a color" items={options.slice(0, 4)} />
        </section>
      </main>
    </MotionProvider>
  );
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Checks />
  </StrictMode>,
);
