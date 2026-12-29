import { useReducer } from 'react';
import { Button, Stagger } from '@fantasy194/morphic';

export default function Example() {
  const [version, replay] = useReducer((n) => n + 1, 0);
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 16 }}>
      <Stagger
        key={version}
        from="center"
        interval={65}
        distance={24}
        style={{ display: 'flex', gap: 6, alignItems: 'center' }}
      >
        {[21, 34, 56, 38, 72, 48, 30, 52, 27, 36, 18].map((height, i) => (
          <div
            key={i}
            style={{
              height,
              width: 11,
              background: 'var(--mp-accent)',
              borderRadius: 6,
              opacity: 1 - Math.abs(i - 5) * 0.105,
            }}
          />
        ))}
      </Stagger>
      <Button size="compact" variant="secondary" onClick={replay}>
        Replay
      </Button>
    </div>
  );
}
