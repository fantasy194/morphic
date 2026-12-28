import { useState } from 'react';
import { CodeBlock, Switch } from '@fantasy194/morphic';

const code = `const visible = items.filter(item => item.visible);
const labels = visible.map(item => item.label);`;

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [numbers, setNumbers] = useState(true);
  const [wrap, setWrap] = useState(true);

  return (
    <div style={{ display: 'grid', width: '100%', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
        <Switch
          size="compact"
          label={zh ? '显示行号' : 'Line numbers'}
          checked={numbers}
          onCheckedChange={setNumbers}
        />
        <Switch
          size="compact"
          label={zh ? '自动换行' : 'Wrap lines'}
          checked={wrap}
          onCheckedChange={setWrap}
        />
      </div>
      <CodeBlock
        label="JavaScript"
        language={zh ? 'zh' : 'en'}
        code={code}
        lineNumbers={numbers}
        wrap={wrap}
      />
    </div>
  );
}
