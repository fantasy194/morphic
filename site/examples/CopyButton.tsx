import { CopyButton } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <span>{zh ? '任务链接' : 'Task link'}</span>
      <CopyButton text="https://example.org/tasks/42" language={zh ? 'zh' : 'en'} />
    </div>
  );
}
