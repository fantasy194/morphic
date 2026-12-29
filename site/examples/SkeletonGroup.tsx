import { useState } from 'react';
import { Button, Skeleton, SkeletonGroup } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [loading, setLoading] = useState(true);
  return (
    <div className="mp:grid mp:gap-4 mp:w-full mp:max-w-80 mp:text-foreground">
      {loading ? (
        <SkeletonGroup label={zh ? '正在加载示例' : 'Loading the example'}>
          <div className="mp:flex mp:items-center mp:gap-3">
            <Skeleton shape="circle" />
            <div className="mp:grid mp:gap-2.25 mp:flex-1">
              <Skeleton style={{ width: '65%' }} />
              <Skeleton style={{ width: '90%' }} />
            </div>
          </div>
          <Skeleton shape="rect" style={{ height: 74 }} />
        </SkeletonGroup>
      ) : (
        <div className="mp:min-h-31">
          <strong>{zh ? '示例内容' : 'Example content'}</strong>
          <p className="mp:text-muted-foreground mp:text-label">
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
