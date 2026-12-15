import { useState } from 'react';
import { MotionProvider, Slider, Surface } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [shape, setShape] = useState(3);
  const zh = locale.startsWith('zh');
  return (
    <MotionProvider superellipse={shape}>
      <Surface as="section" tone="muted" radius={32} style={{ padding: 24, width: '100%' }}>
        <Slider
          min={2}
          max={5}
          step={0.1}
          value={shape}
          label={zh ? '超椭圆指数' : 'Superellipse exponent'}
          onValueChange={setShape}
        />
      </Surface>
    </MotionProvider>
  );
}
