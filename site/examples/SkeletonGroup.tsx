import { useState } from 'react';
import { Button, Skeleton, SkeletonGroup } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [loading, setLoading] = useState(true);
  return (
    <div style={{ display: 'grid', gap: 16, width: '100%', maxWidth: 320, color: 'var(--mp-text)' }}>
      {loading ? (
        <SkeletonGroup label={zh ? '正在加载示例' : 'Loading the example'}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Skeleton shape="circle" />
            <div style={{ display: 'grid', gap: 9, flex: 1 }}>
              <Skeleton style={{ width: '65%' }} />
              <Skeleton style={{ width: '90%' }} />
            </div>
          </div>
          <Skeleton shape="rect" style={{ height: 74 }} />
        </SkeletonGroup>
      ) : (
        <div style={{ minHeight: 124 }}>
          <strong>{zh ? '示例内容' : 'Example content'}</strong>
          <p style={{ color: 'var(--mp-muted)', fontSize: 13 }}>
            {zh
              ? '占位符由宿主在内容可用后替换。'
              : 'The host replaces placeholders when content is available.'}
          </p>
        </div>
      )}
      <Button variant="secondary" onClick={() => setLoading((value) => !value)}>
        {loading ? (zh ? '显示示例内容' : 'Show sample content') : zh ? '显示占位符' : 'Show placeholders'}
      </Button>
    </div>
  );
}
