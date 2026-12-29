import { useState } from 'react';
import { Button, Link, buttonVariants } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [saved, setSaved] = useState(false);
  return (
    <div className="mp:flex mp:flex-wrap mp:items-center mp:justify-center mp:gap-3">
      <Button
        variant={saved ? 'destructive' : 'primary'}
        aria-pressed={saved}
        onClick={() => setSaved(!saved)}
      >
        {saved ? (zh ? '移除收藏' : 'Remove bookmark') : zh ? '收藏指南' : 'Bookmark guide'}
      </Button>
      <Link href="https://fantasy194.github.io/morphic/docs/motion.md" className={buttonVariants({ variant: 'outline' })}>
        {zh ? '阅读指南' : 'Read guide'}
      </Link>
      <Button variant="ghost" disabled={!saved} onClick={() => setSaved(false)}>
        {zh ? '重置' : 'Reset'}
      </Button>
    </div>
  );
}
