import { Slider, RollingNumber } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <Slider
      magneticStop
      label={zh ? '强度' : 'Intensity'}
      maxActionLabel={zh ? '将强度设为最高' : 'Set Intensity to maximum'}
      defaultValue={100}
      getAriaValueText={(value) => value + '%'}
      formatValue={(value) => <RollingNumber value={value} suffix="%" />}
      startLabel={zh ? '低' : 'Low'}
      endLabel={zh ? '最高' : 'Ultra'}
    />
  );
}
