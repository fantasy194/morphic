import { CodeBlock } from '@fantasy194/morphic';

const example = `const task = {
  title: 'Review the project brief',
  status: 'in progress',
};

// Render the confirmed task.
console.log(task.title);`;

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  return <CodeBlock code={example} label="TypeScript" language={locale.startsWith('zh') ? 'zh' : 'en'} />;
}
