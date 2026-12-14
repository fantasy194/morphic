import { RadioGroup } from '@fantasy194/morphic';

export default function Example() {
  return (
    <RadioGroup
      name="quality"
      label="Playback quality"
      defaultValue="high"
      items={[
        { value: 'low', label: 'Low' },
        { value: 'high', label: 'High' },
        { value: 'lossless', label: 'Lossless' },
      ]}
    />
  );
}
