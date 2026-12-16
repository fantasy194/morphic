import { useState } from 'react';
import { Button, RollingNumber } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [stars, setStars] = useState(24);
  return (
    <Button magnetic onClick={() => setStars((n) => n + 1)}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
        <path d="M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z" fill="currentColor" />
      </svg>
      {locale === 'zh' ? '点赞' : 'Star'} <RollingNumber value={stars} />
    </Button>
  );
}
