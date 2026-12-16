import { RadioGroup } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  return (
    <RadioGroup
      segmented
      name="view"
      label={zh ? '布局' : 'Layout'}
      defaultValue="grid"
      items={[
        { label: zh ? '网格' : 'Grid', value: 'grid' },
        { label: zh ? '列表' : 'List', value: 'list' },
        { label: zh ? '堆叠' : 'Stack', value: 'stack' },
      ]}
    />
  );
}
