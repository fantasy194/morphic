import { useState } from 'react';
import { LiquidTokens } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [numbers, setNumbers] = useState<string[]>(['3', '8']);
  return (
    <div style={{ width: 'min(100%, 420px)', display: 'grid', gap: 12 }}>
      <LiquidTokens
        label={zh ? '编号' : 'Numbers'}
        required
        requiredIndicator={zh ? '必填' : 'Required'}
        value={numbers}
        onValueChange={setNumbers}
        separators={[',', ';', ' ']}
        parseToken={(text) => {
          if (!/^\d+$/.test(text) || Number(text) > 99) {
            return { error: zh ? '请输入 0 到 99 的整数。' : 'Enter whole numbers from 0 to 99.' };
          }
          return { value: String(Number(text)) };
        }}
        hint={
          zh
            ? '用逗号、空格或分号分隔，也可以粘贴多行。'
            : 'Separate with commas, spaces or semicolons, or paste multiple lines.'
        }
        placeholder={zh ? '例如 12, 24' : 'e.g. 12, 24'}
        removeLabel={(number) => (zh ? `移除 ${number}` : `Remove ${number}`)}
      />
      <output aria-live="polite" style={{ color: 'var(--mp-muted)', fontSize: 13, overflowWrap: 'anywhere' }}>
        {zh ? `已接受：${numbers.join(', ') || '无'}` : `Accepted: ${numbers.join(', ') || 'none'}`}
      </output>
    </div>
  );
}
