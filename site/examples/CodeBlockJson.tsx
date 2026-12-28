import { CodeBlock } from '@fantasy194/morphic';

const sample = `{
  "title": "Sketch the garden",
  "complete": false,
  "hours": 2.5,
  "notes": "<keep this as text>",
  "tags": ["ideas", "draft"]
}`;

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  return (
    <CodeBlock code={sample} label="JSON" syntax="json" language={locale.startsWith('zh') ? 'zh' : 'en'} />
  );
}
