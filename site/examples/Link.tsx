import { Link } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <p style={{ margin: 0, lineHeight: 1.7, color: 'var(--mp-text)' }}>
      {zh ? '了解材料参数与弹簧动画，阅读' : 'Learn how material settings and springs work in the '}
      <Link href="./docs/motion.md">{zh ? '动效指南' : 'motion guide'}</Link>
      {zh ? '。' : '.'}
    </p>
  );
}
