import { useEffect, useRef, useState } from 'react';
import { Switch } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const [checked, setChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Switch
      label={zh ? '同步收藏' : 'Sync bookmarks'}
      checked={checked}
      loading={loading}
      onCheckedChange={(next) => {
        setLoading(true);
        timer.current = setTimeout(() => {
          setChecked(next);
          setLoading(false);
        }, 1200);
      }}
    />
  );
}
