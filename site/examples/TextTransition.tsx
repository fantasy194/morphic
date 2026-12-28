import { useState } from 'react';
import { Button, Surface, TextTransition } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const labels = zh ? ['草稿', '等待审核', '已发布'] : ['Draft', 'Ready for review', 'Published'];
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'up' | 'down'>('up');
  const move = (step: number) => {
    setDirection(step > 0 ? 'up' : 'down');
    setIndex((current) => (current + step + labels.length) % labels.length);
  };
  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 16 }}>
      <Surface tone="accent" radius={12} bordered={false} style={{ padding: '10px 14px' }}>
        <TextTransition direction={direction}>{labels[index]}</TextTransition>
      </Surface>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button variant="secondary" onClick={() => move(-1)}>
          {zh ? '上一状态' : 'Previous state'}
        </Button>
        <Button variant="secondary" onClick={() => move(1)}>
          {zh ? '下一状态' : 'Next state'}
        </Button>
      </div>
    </div>
  );
}
