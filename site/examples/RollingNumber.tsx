import { useState } from 'react';
import { Button, Icon, RollingNumber } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const [count, setCount] = useState(10240);
  return (
    <div className="mp:flex mp:items-center mp:gap-3.5">
      <Button
        variant="secondary"
        iconLabel={zh ? '减去 125' : 'Subtract 125'}
        onClick={() => setCount((n) => n - 125)}
      >
        <Icon name="minus" size={18} />
      </Button>
      <output className="mp:font-bold" style={{ fontSize: 'clamp(26px, 4vw, 38px)' }}>
        <RollingNumber value={count} stagger={32} />
      </output>
      <Button
        variant="secondary"
        iconLabel={zh ? '加上 125' : 'Add 125'}
        onClick={() => setCount((n) => n + 125)}
      >
        <Icon name="plus" size={18} />
      </Button>
    </div>
  );
}
