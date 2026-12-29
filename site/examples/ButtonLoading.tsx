import { useEffect, useRef, useState } from 'react';
import { Button } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="mp:grid mp:justify-items-start mp:gap-3">
      <Button
        loading={loading}
        onClick={() => {
          setLoading(true);
          timer.current = setTimeout(() => {
            setSaved(true);
            setLoading(false);
          }, 1200);
        }}
      >
        {zh ? '保存草稿' : 'Save draft'}
      </Button>
      <span role="status">{saved ? (zh ? '已保存' : 'Saved') : zh ? '尚未保存' : 'Not saved yet'}</span>
    </div>
  );
}
