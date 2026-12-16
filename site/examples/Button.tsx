import { useState } from 'react';
import { Button } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const [saved, setSaved] = useState(false);
  return (
    <Button variant={saved ? 'secondary' : 'primary'} aria-pressed={saved} onClick={() => setSaved(!saved)}>
      {saved ? (zh ? '取消收藏' : 'Remove bookmark') : zh ? '收藏' : 'Bookmark'}
    </Button>
  );
}
