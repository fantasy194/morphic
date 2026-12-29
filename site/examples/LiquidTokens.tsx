import { useState } from 'react';
import { LiquidTokens, RollingNumber } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [tags, setTags] = useState<string[]>(['Design', 'Web']);
  return (
    <div className="mp:w-full mp:max-w-105 mp:grid mp:gap-3">
      <LiquidTokens
        label={zh ? '任务标签' : 'Task labels'}
        value={tags}
        onValueChange={setTags}
        options={['Design', 'Web', 'Docs', 'Research', 'Mobile']}
        name="labels"
        placeholder={zh ? '添加标签' : 'Add a label'}
        hint={
          zh ? '输入后按 Enter 添加，也可以从建议中选择。' : 'Type and press Enter, or choose a suggestion.'
        }
        removeLabel={(tag) => (zh ? `移除 ${tag}` : `Remove ${tag}`)}
        suggestionsLabel={zh ? '标签建议' : 'Suggested labels'}
      />
      <output aria-live="polite" aria-atomic="true" className="mp:text-muted-foreground mp:text-label">
        <RollingNumber value={tags.length} locale={locale} />
        {zh ? ' 个标签' : tags.length === 1 ? ' label' : ' labels'}
      </output>
    </div>
  );
}
