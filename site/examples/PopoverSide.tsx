import { useState } from 'react';
import { Icon, Input, MorphingPopover, SegmentedControl, Switch } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [side, setSide] = useState<'left' | 'right'>('right');
  const [detached, setDetached] = useState(false);
  const [query, setQuery] = useState('Morphic');

  return (
    <div style={{ display: 'grid', gap: 18, width: '100%' }}>
      <SegmentedControl
        size="compact"
        label={zh ? '展开方向' : 'Open toward'}
        value={side}
        onValueChange={(value) => setSide(value === 'left' ? 'left' : 'right')}
        items={[
          { value: 'left', label: zh ? '向左' : 'Left' },
          { value: 'right', label: zh ? '向右' : 'Right' },
        ]}
      />
      <Switch
        label={zh ? '留出 8px 间距' : 'Add an 8px gap'}
        size="compact"
        checked={detached}
        onCheckedChange={setDetached}
      />
      <div style={{ display: 'flex', justifyContent: side === 'right' ? 'flex-start' : 'flex-end' }}>
        <MorphingPopover
          trigger={<Icon name="search" size={17} />}
          triggerLabel={zh ? '打开搜索' : 'Open search'}
          triggerSize={34}
          side={side}
          align="start"
          width={268}
          gap={detached ? 8 : 0}
          title={zh ? '搜索' : 'Search'}
          closeLabel={zh ? '关闭搜索' : 'Close search'}
        >
          <Input
            density="compact"
            type="search"
            aria-label={zh ? '搜索内容' : 'Search text'}
            value={query}
            onValueChange={setQuery}
            clearable
            clearLabel={zh ? '清空搜索' : 'Clear search'}
          />
        </MorphingPopover>
      </div>
    </div>
  );
}
