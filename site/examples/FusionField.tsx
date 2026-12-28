import { useState } from 'react';
import { FusionField, Slider } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [distance, setDistance] = useState(102);
  return (
    <div style={{ width: '100%', display: 'grid', gap: 16 }}>
      <FusionField
        showFields
        label={zh ? '拖动双圆' : 'Drag the circles'}
        minDistance={0}
        value={distance}
        onValueChange={setDistance}
      />
      <Slider
        label={zh ? '圆心间距' : 'Distance'}
        min={0}
        max={215}
        value={distance}
        suffix="px"
        onValueChange={setDistance}
      />
    </div>
  );
}
