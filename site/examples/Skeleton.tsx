import { Skeleton } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <div
      style={{
        display: 'grid',
        gap: 12,
        width: '100%',
        maxWidth: 320,
        color: 'var(--mp-muted)',
        fontSize: 13,
      }}
    >
      <span>{zh ? '占位形状' : 'Placeholder shapes'}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Skeleton shape="circle" />
        <Skeleton style={{ width: '60%' }} />
      </div>
      <Skeleton shape="rect" />
    </div>
  );
}
