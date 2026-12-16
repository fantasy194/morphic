import { useState } from 'react';
import { Button, RollingNumber } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const [count, setCount] = useState(10240);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <Button
        variant="secondary"
        iconLabel={zh ? '减去 125' : 'Subtract 125'}
        onClick={() => setCount((n) => n - 125)}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
          <path d="M2 8h12" stroke="currentColor" strokeWidth="2" />
        </svg>
      </Button>
      <output style={{ fontSize: 'clamp(26px, 4vw, 38px)', fontWeight: 700 }}>
        <RollingNumber value={count} stagger={32} />
      </output>
      <Button
        variant="secondary"
        iconLabel={zh ? '加上 125' : 'Add 125'}
        onClick={() => setCount((n) => n + 125)}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
          <path d="M2 8h12M8 2v12" stroke="currentColor" strokeWidth="2" />
        </svg>
      </Button>
    </div>
  );
}
