import { CodeBlock } from '@fantasy194/morphic';
import { useLocale } from './commons';

const sources = import.meta.glob<string>('./examples/*.tsx', {
  eager: true,
  import: 'default',
  query: '?raw',
});

export default function ExampleCode({ file }: { file: string }) {
  return <CodeBlock language={useLocale()} code={sources[file].trimEnd()} label="TSX" />;
}
