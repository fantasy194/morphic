import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { Check, Copy } from 'lucide-react';
import catalog from './catalog.json';
import metadata from '../package.json';

export { catalog };
export const version = metadata.version;
export const repo = 'https://github.com/fantasy194/morphic';
export const install = `npm install git+${repo}.git#v${version}`;
export const language = createContext(false);
export function useText() {
  const zh = useContext(language);
  return (english: string, chinese: string) => (zh ? chinese : english);
}

export const route = (name: string) => '#/components/' + name;
export const title = (name: string) => name.replace(/([a-z])([A-Z])/g, '$1 $2');

export function Demo({ name, component: Example }: { name: string; component: ComponentType }) {
  return (
    <div className="demo" data-example={name}>
      <Example />
    </div>
  );
}

export function CopyButton({
  text,
  children,
  className,
}: {
  text: string;
  children?: ReactNode;
  className?: string;
}) {
  const t = useText();
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setStatus('copied');
    } catch {
      setStatus('error');
    }
    timer.current = window.setTimeout(() => setStatus('idle'), 2200);
  };
  return (
    <button type="button" onClick={copy} className={className ?? 'copy'} aria-live="polite">
      {status === 'copied' ? <Check size={16} /> : <Copy size={16} />}
      {status === 'copied'
        ? t('Copied', '已复制')
        : status === 'error'
          ? t('Select code to copy', '请选择代码复制')
          : (children ?? t('Copy', '复制'))}
    </button>
  );
}

// Tokenize only for color. React renders the original text without injecting HTML.
function highlight(code: string) {
  const fragments = code.split(
    /(\/\/[^\n]*|'[^'\n]*'|"[^"\n]*"|\b(?:export|import|default|function|const|return|from|type|interface|declare|extends|true|false)\b|\b[A-Z]\w*\b|\b\d+(?:\.\d+)?\b)/g,
  );
  return fragments.map((part, index) => {
    if (index % 2 === 0) return part;
    const kind = part.startsWith('//')
      ? 'comment'
      : /^['"]/.test(part)
        ? 'string'
        : /^[A-Z]/.test(part)
          ? 'name'
          : /^\d/.test(part)
            ? 'number'
            : 'keyword';
    return (
      <span className={`code-${kind}`} key={index}>
        {part}
      </span>
    );
  });
}

export function Code({ code, label = 'TSX' }: { code: string; label?: string }) {
  return (
    <div className="code-block">
      <div className="code-label">
        <span>{label}</span>
        <CopyButton text={code} key={code} />
      </div>
      <pre tabIndex={0}>
        <code>{label === 'Terminal' ? code : highlight(code)}</code>
      </pre>
    </div>
  );
}
