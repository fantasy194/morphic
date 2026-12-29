import { useState } from 'react';
import { CodeBlock, Switch } from '@fantasy194/morphic';

const code = `const visible = items.filter(item => item.visible);
const labels = visible.map(item => item.label);`;

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [numbers, setNumbers] = useState(true);
  const [wrap, setWrap] = useState(true);

  return (
    <div className="mp:grid mp:w-full mp:gap-3">
      <div className="mp:flex mp:flex-wrap mp:gap-y-1 mp:gap-x-4">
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
