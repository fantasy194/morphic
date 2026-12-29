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
    <div className="mp:flex mp:items-center mp:flex-wrap mp:gap-4">
      <div className="mp:grid mp:gap-1">
        <span className="mp:text-muted-foreground mp:text-label">{zh ? '示例预算' : 'Sample budget'}</span>
        <output className="mp:font-bold" style={{ fontSize: 'clamp(24px, 4vw, 34px)' }}>
          <Amount value={amount} locale={locale} />
        </output>
        <span className="mp:text-muted-foreground mp:text-label">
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
