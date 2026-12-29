import { useState } from 'react';
import { Slider } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [threshold, setThreshold] = useState(65);
  const zh = locale.startsWith('zh');
  return (
    <div className="mp:w-full mp:max-w-80">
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
