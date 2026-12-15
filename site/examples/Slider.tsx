import { useState } from 'react';
import { Slider } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [threshold, setThreshold] = useState(65);
  const zh = locale.startsWith('zh');
  return (
    <div style={{ width: 'min(100%, 320px)' }}>
      <Slider
        label={zh ? '优先级阈值' : 'Priority threshold'}
        min={0}
        max={100}
        value={threshold}
        onValueChange={setThreshold}
        suffix="%"
        name="priority"
      />
    </div>
  );
}
