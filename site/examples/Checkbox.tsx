import { Checkbox } from '@fantasy194/morphic';

export default function Example() {
  return (
    <div style={{ display: 'grid' }}>
      <Checkbox name="updates" label="Release notes" defaultChecked />
      <Checkbox name="previews" label="Early previews" />
    </div>
  );
}
