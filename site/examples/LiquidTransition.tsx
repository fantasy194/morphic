import { useState } from 'react';
import { Button, LiquidTransition } from '@fantasy194/morphic';

export default function Example() {
  const steps = ['Queued', 'Mixing', 'Export', 'Ready'];
  const [active, setActive] = useState(0);
  return (
    <div style={{ display: 'grid', width: '100%', gap: 24 }}>
      <LiquidTransition label="Simulated export" steps={steps} active={active} />
      <Button variant="secondary" onClick={() => setActive((active + 1) % steps.length)}>
        {active === steps.length - 1 ? 'Restart' : 'Simulate next step'}
      </Button>
    </div>
  );
}
