import { CodeBlock } from '@fantasy194/morphic';
import { useLocale } from './commons';
import api from './generated/api.json';

export default function ApiCode({ name }: { name: string }) {
  return <CodeBlock language={useLocale()} code={api[name as keyof typeof api]} label={name} />;
}
