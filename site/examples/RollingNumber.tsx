import { useState } from 'react';
import { IconButton, RollingNumber } from '@fantasy194/morphic';

export default function Example() {
  const [count, setCount] = useState(10240);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <IconButton variant="secondary" label="Subtract 125" onClick={() => setCount((n) => n - 125)}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
          <path d="M2 8h12" stroke="currentColor" strokeWidth="2" />
        </svg>
      </IconButton>
      <output style={{ fontSize: 'clamp(26px, 4vw, 38px)', fontWeight: 700 }}>
        <RollingNumber value={count} stagger={32} />
      </output>
      <IconButton variant="secondary" label="Add 125" onClick={() => setCount((n) => n + 125)}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
          <path d="M2 8h12M8 2v12" stroke="currentColor" strokeWidth="2" />
        </svg>
      </IconButton>
    </div>
  );
}
