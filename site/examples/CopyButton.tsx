import { CopyButton } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <div className="mp:flex mp:items-center mp:gap-3">
      <span>{zh ? '任务链接' : 'Task link'}</span>
      <CopyButton text="https://example.org/tasks/42" language={zh ? 'zh' : 'en'} />
    </div>
  );
}
