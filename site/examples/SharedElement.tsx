import { useState } from 'react';
import { SharedElement, SharedLayout } from '@fantasy194/morphic';

const prints = [
  { name: 'Tide', paper: '#c7b8ff', ink: '#4930ac', motif: 'M-4 18 Q24 -8 50 18 T104 18' },
  { name: 'Orbit', paper: '#ffca71', ink: '#bb4229', motif: 'M5 50 A45 38 0 1 0 95 50 A45 38 0 1 0 5 50' },
  { name: 'Peak', paper: '#9de8c7', ink: '#174b43', motif: 'M-4 54 50 8 104 54' },
];

function Print({ artwork, featured }: { artwork: (typeof prints)[number]; featured?: boolean }) {
  const { name, paper, ink, motif } = artwork;
  return (
    <SharedElement
      layoutId={name}
      aria-hidden
      style={{ display: 'block', position: 'relative', pointerEvents: 'none', zIndex: featured ? 2 : 1 }}
    >
      <svg viewBox="0 0 100 100" style={{ display: 'block', width: '100%', borderRadius: '16%' }}>
        <rect width="100" height="100" fill={paper} />
        <circle cx="66" cy="29" r="19" fill="#fffae0" />
        {Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            d={motif}
            transform={name === 'Orbit' ? `rotate(${i * 12} 50 50)` : `translate(0 ${i * 11})`}
            fill="none"
            stroke={ink}
            strokeWidth={name === 'Orbit' ? 2.3 : 5}
          />
        ))}
      </svg>
    </SharedElement>
  );
}

export default function Example() {
  const [current, setCurrent] = useState(prints[0]);
  return (
    <SharedLayout>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 144px) 118px',
          gap: 24,
          alignItems: 'center',
          isolation: 'isolate',
        }}
      >
        <Print key={current.name} artwork={current} featured />
        <div role="group" aria-label="Choose a print">
          {prints.map((print) => {
            const selected = current === print;
            return (
              <button
                type="button"
                key={print.name}
                aria-pressed={selected}
                onClick={() => setCurrent(print)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '32px 1fr',
                  gap: 12,
                  alignItems: 'center',
                  textAlign: 'left',
                  width: '100%',
                  height: 48,
                  padding: '0 8px',
                  border: 0,
                  borderRadius: 12,
                  background: selected ? 'var(--mp-soft)' : 'transparent',
                  color: selected ? 'var(--mp-accent)' : 'inherit',
                  font: 'inherit',
                  fontWeight: 650,
                  cursor: 'pointer',
                }}
              >
                {selected ? (
                  <svg viewBox="0 0 32 32" aria-hidden="true">
                    <path
                      d="M8 16l5 5 11-11"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <Print artwork={print} />
                )}
                {print.name}
              </button>
            );
          })}
        </div>
      </div>
    </SharedLayout>
  );
}
