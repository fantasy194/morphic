import { useState } from 'react';
import { Button, FusionPair, useSpring } from '@fantasy194/morphic';

export default function Example() {
  const [joined, setJoined] = useState(true);
  const distance = useSpring(joined ? 78 : 140);
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 10 }}>
      <svg
        viewBox="0 0 240 100"
        width="240"
        aria-hidden="true"
        style={{ color: 'var(--mp-accent)', maxWidth: '100%' }}
      >
        <FusionPair
          x1={120 - distance / 2}
          y1={50}
          r1={36}
          x2={120 + distance / 2}
          y2={50}
          r2={28}
          radius={16}
        />
      </svg>
      <Button variant="secondary" onClick={() => setJoined(!joined)}>
        {joined ? 'Separate' : 'Join'}
      </Button>
    </div>
  );
}
