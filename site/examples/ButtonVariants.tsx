import { useState } from 'react';
import { Button, Link, Surface, buttonVariants } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [removed, setRemoved] = useState(false);
  return (
    <Surface
      as="section"
      aria-label={zh ? '阅读清单' : 'Reading list'}
      className="mp:grid mp:w-full mp:max-w-96 mp:gap-4 mp:p-4"
    >
      <strong>{zh ? '阅读清单' : 'Reading list'}</strong>
      <div className="mp:flex mp:flex-wrap mp:items-center mp:justify-between mp:gap-3">
        <div aria-live="polite" aria-atomic="true">
          {removed ? (
            <span className="mp:text-label mp:text-muted-foreground">
              {zh ? '清单已空' : 'Your list is empty'}
            </span>
          ) : (
            <Link
              href="https://fantasy194.github.io/morphic/docs/motion.md"
              className={buttonVariants({ variant: 'outline' })}
            >
              {zh ? '动效指南' : 'Motion guide'}
            </Link>
          )}
        </div>
        <Button variant={removed ? 'primary' : 'destructive'} onClick={() => setRemoved(!removed)}>
          {removed ? (zh ? '恢复指南' : 'Restore guide') : zh ? '移出清单' : 'Remove from list'}
        </Button>
      </div>
    </Surface>
  );
}
