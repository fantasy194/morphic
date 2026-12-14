import { Select } from '@fantasy194/morphic';

export default function Example() {
  return (
    <Select
      name="output"
      label="Audio output"
      defaultValue="studio"
      items={[
        { value: 'studio', label: 'Studio speakers' },
        { value: 'headphones', label: 'Headphones' },
        { value: 'phone', label: 'Phone', disabled: true },
      ]}
    />
  );
}
