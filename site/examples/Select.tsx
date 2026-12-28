import { Icon, Select } from '@fantasy194/morphic';

export default function Example() {
  return (
    <Select
      name="output"
      label="Audio output"
      defaultValue="studio"
      items={[
        {
          value: 'studio',
          label: 'Studio speakers',
          icon: <Icon name="volume-2" size={19} />,
        },
        {
          value: 'headphones',
          label: 'Headphones',
          icon: <Icon name="headphones" size={19} />,
        },
        {
          value: 'tv',
          label: 'Living room',
          icon: <Icon name="monitor" size={19} />,
        },
        {
          value: 'phone',
          label: 'Phone',
          disabled: true,
          icon: <Icon name="smartphone" size={19} />,
        },
      ]}
    />
  );
}
