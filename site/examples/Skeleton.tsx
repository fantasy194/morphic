import { Skeleton } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <div className="mp:grid mp:gap-3 mp:w-full mp:max-w-80 mp:text-muted-foreground mp:text-label">
      <span>{zh ? '占位形状' : 'Placeholder shapes'}</span>
      <div className="mp:flex mp:items-center mp:gap-3">
        <Skeleton shape="circle" />
        <Skeleton style={{ width: '60%' }} />
      </div>
      <Skeleton shape="rect" />
    </div>
  );
}
