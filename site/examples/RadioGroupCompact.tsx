import { useState } from 'react';
import { RadioGroup, Switch } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [segmented, setSegmented] = useState(true);

  return (
    <div style={{ display: 'grid', width: '100%', gap: 16 }}>
      <Switch
        size="compact"
        label={zh ? '分段显示' : 'Show as segments'}
        checked={segmented}
        onCheckedChange={setSegmented}
      />
      <RadioGroup
        name="view"
        label={zh ? '布局' : 'Layout'}
        size="compact"
        segmented={segmented}
        defaultValue="grid"
        items={[
          { label: zh ? '网格' : 'Grid', value: 'grid' },
          { label: zh ? '列表' : 'List', value: 'list' },
          { label: zh ? '堆叠' : 'Stack', value: 'stack' },
        ]}
      />
    </div>
  );
}
