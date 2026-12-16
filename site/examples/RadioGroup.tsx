import { RadioGroup } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  return (
    <RadioGroup
      name="quality"
      label={zh ? '播放音质' : 'Playback quality'}
      defaultValue="high"
      items={[
        { value: 'low', label: zh ? '标准' : 'Low' },
        { value: 'high', label: zh ? '高清' : 'High' },
        { value: 'lossless', label: zh ? '无损' : 'Lossless' },
      ]}
    />
  );
}
