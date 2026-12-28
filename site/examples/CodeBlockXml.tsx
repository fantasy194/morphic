import type { CSSProperties } from 'react';
import { CodeBlock } from '@fantasy194/morphic';

const sample = `<?xml version="1.0" encoding="UTF-8"?>
<garden status="planned">
  <!-- The note stays readable and selectable. -->
  <title>Evening garden</title>
  <note><![CDATA[Keep a place for shade & water.]]></note>
</garden>`;

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const sizing = { '--mp-code-font-size': '13px', '--mp-code-line-height': 1.6 } as CSSProperties;
  return (
    <div style={sizing}>
      <CodeBlock
        code={sample}
        label="XML"
        syntax="xml"
        wrap
        lineNumbers
        language={locale.startsWith('zh') ? 'zh' : 'en'}
      />
    </div>
  );
}
