import { Checkbox } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <div style={{ display: 'grid' }}>
      <Checkbox name="updates" label={zh ? '更新说明' : 'Release notes'} defaultChecked />
      <Checkbox name="previews" label={zh ? '提前体验' : 'Early previews'} />
    </div>
  );
}
