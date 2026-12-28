import { useState } from 'react';
import { Checkbox, MorphingPopover } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [pinned, setPinned] = useState(true);
  return (
    <MorphingPopover
      title={zh ? '筛选曲目' : 'Filter tracks'}
      trigger={zh ? '更多筛选' : 'More filters'}
      closeLabel={zh ? '关闭' : 'Close popover'}
    >
      <Checkbox label={zh ? '仅收藏曲目' : 'Favorites only'} checked={pinned} onCheckedChange={setPinned} />
    </MorphingPopover>
  );
}
