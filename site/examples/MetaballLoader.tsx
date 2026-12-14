import { useState } from 'react';
import { Button, MetaballLoader } from '@fantasy194/morphic';

export default function Example() {
  const [paused, setPaused] = useState(false);
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 10 }}>
      <MetaballLoader label="Processing" size={104} paused={paused} />
      <Button variant="secondary" onClick={() => setPaused(!paused)}>
        {paused ? 'Resume' : 'Pause'}
      </Button>
    </div>
  );
}
