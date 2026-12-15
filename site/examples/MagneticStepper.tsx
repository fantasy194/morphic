import { useState } from 'react';
import { MagneticStepper } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [estimate, setEstimate] = useState(8);
  return (
    <div style={{ width: 'min(100%, 290px)' }}>
      <MagneticStepper
        label={zh ? '预估工时' : 'Estimate'}
        value={estimate}
        onValueChange={setEstimate}
        min={0}
        max={80}
        step={0.5}
        name="estimate"
        unit={zh ? '小时' : 'h'}
        decreaseLabel={zh ? '减少预估工时' : 'Decrease estimate'}
        increaseLabel={zh ? '增加预估工时' : 'Increase estimate'}
        invalidMessage={zh ? '请输入 0 到 80 之间的数字。' : 'Enter a number from 0 to 80.'}
        hint={zh ? '可直接输入，也可用方向键调整。' : 'Type a value or use the arrow keys.'}
      />
    </div>
  );
}
