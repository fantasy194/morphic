import { useState } from 'react';
import { Icon, Input, Switch } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [compact, setCompact] = useState(true);
  const [reveal, setReveal] = useState(false);
  const density = compact ? 'compact' : 'default';

  return (
    <div style={{ display: 'grid', width: '100%', gap: 16 }}>
      <Switch
        size="compact"
        label={zh ? '紧凑布局' : 'Compact layout'}
        checked={compact}
        onCheckedChange={setCompact}
      />
      <Input
        density={density}
        type="search"
        size={18}
        label={zh ? '搜索' : 'Search'}
        defaultValue="Morphic"
        clearable
        clearLabel={zh ? '清空搜索' : 'Clear search'}
      />
      <Input
        density={density}
        type={reveal ? 'text' : 'password'}
        autoComplete="off"
        label={zh ? '隐藏文本' : 'Masked text'}
        placeholder={zh ? '输入示例文字' : 'Type sample text'}
        clearable
        clearLabel={zh ? '清空示例文字' : 'Clear sample text'}
        endAction={{
          label: reveal ? (zh ? '隐藏文字' : 'Hide text') : zh ? '显示文字' : 'Show text',
          icon: <Icon name={reveal ? 'eye-off' : 'eye'} />,
          onClick: () => setReveal(!reveal),
        }}
      />
    </div>
  );
}
