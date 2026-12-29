import { morphicPalettes, type MorphicPalette } from '@fantasy194/morphic';

const labels: Record<MorphicPalette, [string, string]> = {
  violet: ['Violet', '紫罗兰'],
  blue: ['Blue', '海蓝'],
  teal: ['Teal', '青绿'],
  aqua: ['Aqua', '水青'],
  cyan: ['Cyan', '青蓝'],
  amber: ['Amber', '琥珀'],
  rose: ['Rose', '玫瑰'],
  slate: ['Slate', '石板灰'],
};
export const palettes = morphicPalettes.map((name) => [name, ...labels[name]] as const);
