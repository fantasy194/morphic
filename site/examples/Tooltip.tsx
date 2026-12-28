import { Button, Tooltip } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const title = zh ? '带有很长名称的收藏夹' : 'A collection with a very long name';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <Tooltip content={title} overflowOnly>
        <span
          tabIndex={0}
          style={{
            display: 'block',
            width: 120,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {title}
        </span>
      </Tooltip>
      <Tooltip content={zh ? '收藏当前项目' : 'Bookmark this item'}>
        <Button iconLabel={zh ? '收藏' : 'Bookmark'}>☆</Button>
      </Tooltip>
    </div>
  );
}
