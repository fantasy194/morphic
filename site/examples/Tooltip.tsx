import { useState } from 'react';
import { Button, Icon, Tooltip } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [saved, setSaved] = useState(false);
  const title = zh ? '带有很长名称的收藏夹' : 'A collection with a very long name';
  const hint = saved ? (zh ? '取消收藏' : 'Remove bookmark') : zh ? '收藏当前项目' : 'Bookmark this item';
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
      <Tooltip content={hint}>
        <Button iconLabel={zh ? '收藏' : 'Bookmark'} aria-pressed={saved} onClick={() => setSaved(!saved)}>
          <Icon name="bookmark" size={20} fill={saved ? 'currentColor' : 'none'} />
        </Button>
      </Tooltip>
    </div>
  );
}
