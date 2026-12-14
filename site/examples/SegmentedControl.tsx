import { SegmentedControl } from '@fantasy194/morphic';

export default function Example() {
  return (
    <SegmentedControl
      name="view"
      label="Layout"
      defaultValue="grid"
      items={[
        { label: 'Grid', value: 'grid' },
        { label: 'List', value: 'list' },
        { label: 'Stack', value: 'stack' },
      ]}
    />
  );
}
