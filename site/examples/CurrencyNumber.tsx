import { useState } from 'react';
import { Button, RollingNumber } from '@fantasy194/morphic';

function Amount({ value, locale }: { value: number | null; locale: string }) {
  const zh = locale.startsWith('zh');
  if (value === null || !Number.isFinite(value)) {
    return <span>{zh ? '暂无金额' : 'Amount unavailable'}</span>;
  }
  return (
    <RollingNumber
      value={value}
      locale={zh ? 'zh-CN' : 'en-US'}
      format={{ style: 'currency', currency: 'USD', currencyDisplay: 'code' }}
    />
  );
}

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [amount, setAmount] = useState(1280.5);
  return (
    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
      <div style={{ display: 'grid', gap: 4 }}>
        <span style={{ color: 'var(--mp-muted)', fontSize: 13 }}>{zh ? '示例预算' : 'Sample budget'}</span>
        <output style={{ fontSize: 'clamp(24px, 4vw, 34px)', fontWeight: 700 }}>
          <Amount value={amount} locale={locale} />
        </output>
        <span style={{ color: 'var(--mp-muted)', fontSize: 13 }}>
          {zh ? '待定预算：' : 'Pending budget: '}
          <Amount value={null} locale={locale} />
        </span>
      </div>
      <Button variant="secondary" size="compact" onClick={() => setAmount((value) => value + 25)}>
        {zh ? '增加 25' : 'Add 25'}
      </Button>
    </div>
  );
}
