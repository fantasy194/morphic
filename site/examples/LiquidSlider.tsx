import { LiquidSlider, RollingNumber } from '@fantasy194/morphic';

export default function Example() {
  return (
    <LiquidSlider
      label="Intensity"
      defaultValue={100}
      getAriaValueText={(value) => value + '%'}
      formatValue={(value) => <RollingNumber value={value} suffix="%" />}
      startLabel="Low"
      endLabel="Ultra"
    />
  );
}
