import { Link } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <p className="mp:m-0 mp:leading-[1.7] mp:text-foreground">
      {zh ? '了解材料参数与弹簧动画，阅读' : 'Learn how material settings and springs work in the '}
      <Link href="https://fantasy194.github.io/morphic/docs/motion.md">{zh ? '动效指南' : 'motion guide'}</Link>
      {zh ? '。' : '.'}
    </p>
  );
}
