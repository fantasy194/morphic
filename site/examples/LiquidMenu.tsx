import { useState } from 'react';
import { LiquidMenu } from '@fantasy194/morphic';

const actions = [
  { label: 'Note', path: 'M5 3h14v12l-6 6H5z M13 21v-6h6 M9 8h6 M9 11h3' },
  { label: 'Image', path: 'M4 4h16v16H4z M4 16l5-5 4 4 2-2 5 5 M15 8h1' },
  { label: 'Link', path: 'M9 15l6-6 M8 10l-3 3a4 4 0 0 0 6 6l3-3 M10 8l3-3a4 4 0 0 1 6 6l-3 3' },
];

export default function Example() {
  const [selected, setSelected] = useState('Add an item');
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 14 }}>
      <LiquidMenu
        label="Quick actions"
        onSelect={setSelected}
        items={actions.map(({ label, path }) => ({
          value: label,
          label,
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
          ),
        }))}
      />
      <output>{selected}</output>
    </div>
  );
}
