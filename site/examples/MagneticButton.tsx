import { useState } from 'react';
import { Button, Icon, RollingNumber } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [stars, setStars] = useState(24);
  return (
    <Button magnetic onClick={() => setStars((n) => n + 1)}>
      <Icon name="sparkle" size={18} fill="currentColor" />
      {locale === 'zh' ? '点赞' : 'Star'} <RollingNumber value={stars} />
    </Button>
  );
}
