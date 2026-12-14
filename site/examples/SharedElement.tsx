import { useState } from 'react';
import { SharedLayout, SharedElement } from '@fantasy194/morphic';

export default function Example() {
  const [active, setActive] = useState('Week');
  return (
    <SharedLayout>
      <div style={{ display: 'flex', gap: 8 }}>
        {['Day', 'Week', 'Month'].map((period) => (
          <button
            type="button"
            key={period}
            onClick={() => setActive(period)}
            aria-pressed={active === period}
            style={{
              position: 'relative',
              padding: '12px 14px',
              border: 0,
              background: 'transparent',
              cursor: 'pointer',
              font: 'inherit',
              color: active === period ? 'var(--mp-accent)' : 'inherit',
            }}
          >
            {active === period && (
              <SharedElement
                layoutId="period"
                aria-hidden
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 24,
                  background: 'color-mix(in srgb, var(--mp-accent) 11%, transparent)',
                  pointerEvents: 'none',
                }}
              />
            )}
            <span style={{ position: 'relative', zIndex: 1 }}>{period}</span>
          </button>
        ))}
      </div>
    </SharedLayout>
  );
}
