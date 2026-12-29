'use client';

import * as React from 'react';
import { Button } from './button.js';
import { cornerStyle } from '../../lib/geometry/corners.js';
import { Icon } from '../../primitives/icon.js';
import { cn } from '../../lib/utils.js';
import { useMotion } from '../../motion/provider.js';
import { TextTransition } from './text-transition.js';

export interface CopyButtonProps {
  /** The exact string to place on the clipboard. */
  text: string;
  /** Override the code-selection hint when copying a URL or another value. */
  errorLabel?: string;
  children?: React.ReactNode;
  className?: string;
  language?: 'en' | 'zh';
}

/** Copy a string and report whether clipboard access succeeded. */
export function CopyButton({ text, children, className, language = 'en', errorLabel }: CopyButtonProps) {
  const [status, setStatus] = React.useState<'idle' | 'copying' | 'copied' | 'error'>('idle');
  const mounted = React.useRef(true);
  const request = React.useRef(0);
  const latestText = React.useRef(text);
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  latestText.current = text;

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current += 1;
      clearTimeout(timer.current);
    };
  }, []);

  React.useEffect(() => {
    request.current += 1;
    clearTimeout(timer.current);
    setStatus('idle');
  }, [text]);

  async function copy() {
    const id = ++request.current;
    const requestedText = text;
    clearTimeout(timer.current);
    setStatus('copying');
    let next: 'copied' | 'error';
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(requestedText);
      next = 'copied';
    } catch {
      next = 'error';
    }
    // A newer click, updated text, or unmount makes an earlier result stale.
    if (!mounted.current || request.current !== id || latestText.current !== requestedText) return;
    setStatus(next);
    timer.current = setTimeout(() => {
      if (mounted.current && request.current === id) setStatus('idle');
    }, 2200);
  }

  const zh = language === 'zh';
  const label =
    status === 'copying'
      ? zh
        ? '正在复制…'
        : 'Copying…'
      : status === 'copied'
        ? zh
          ? '已复制'
          : 'Copied'
        : status === 'error'
          ? (errorLabel ?? (zh ? '请选择代码复制' : 'Select code to copy'))
          : (children ?? (zh ? '复制' : 'Copy'));
  return (
    <Button
      data-slot="copy-button"
      variant="ghost"
      size="compact"
      onClick={copy}
      className={cn('mp-copy-button mp:whitespace-nowrap', className)}
      aria-live="polite"
    >
      <Icon name={status === 'copied' ? 'check' : 'copy'} size={16} />
      {typeof label === 'string' ? <TextTransition>{label}</TextTransition> : label}
    </Button>
  );
}

export interface CodeBlockProps {
  /** Rendered as text and never executed. */
  code: string;
  /** Label shown above the code. Defaults to TSX. */
  label?: string;
  language?: 'en' | 'zh';
  /** Colors for TSX, JSON or XML, or no coloring for plain text.
   * Very large or token-dense input remains selectable but is shown without coloring. */
  syntax?: 'tsx' | 'json' | 'xml' | 'text';
  /** Wrap long lines instead of scrolling horizontally. */
  wrap?: boolean;
  /** Show visual line numbers without adding them to the source. */
  lineNumbers?: boolean;
}

type TokenKind = 'comment' | 'string' | 'name' | 'number' | 'keyword' | 'property';
type Token = { start: number; end: number; kind: TokenKind };
const maxHighlightLength = 250_000;
const maxHighlightTokens = 8_000;

// Coloring is deliberately bounded: exceptionally large or token-dense inputs
// remain plain text rather than allocating an unbounded number of DOM nodes.
function highlightTsx(code: string): Token[] | null {
  const expression =
    /\/\/[^\n]*|'[^'\n]*'|"[^"\n]*"|\b(?:export|import|default|function|const|return|from|type|interface|declare|extends|true|false)\b|\b[A-Z]\w*\b|\b\d+(?:\.\d+)?\b/g;
  const tokens: Token[] = [];
  for (const match of code.matchAll(expression)) {
    const part = match[0];
    const kind: TokenKind = part.startsWith('//')
      ? 'comment'
      : /^['"]/.test(part)
        ? 'string'
        : /^[A-Z]/.test(part)
          ? 'name'
          : /^\d/.test(part)
            ? 'number'
            : 'keyword';
    tokens.push({ start: match.index, end: match.index + part.length, kind });
    if (tokens.length > maxHighlightTokens) return null;
  }
  return tokens;
}

// A small scanner keeps every original character in order. It never interprets
// markup or parses JSON, so incomplete input is still readable and copyable.
function highlightJson(code: string): Token[] | null {
  const tokens: Token[] = [];
  const value = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|(?:true|false|null)(?![\w$])/y;
  let index = 0;
  while (index < code.length) {
    const start = index;
    let kind: 'property' | 'string' | 'number' | 'keyword' | undefined;
    if (code[index] === '"') {
      index += 1;
      while (index < code.length && code[index] !== '"') {
        index += code[index] === '\\' && index + 1 < code.length ? 2 : 1;
      }
      if (index < code.length) {
        index += 1;
        let next = index;
        while (next < code.length && /\s/.test(code[next])) next += 1;
        kind = code[next] === ':' ? 'property' : 'string';
      }
    } else if (/[-0-9tfn]/.test(code[index]) && (index === 0 || /[\s\[{: ,]/.test(code[index - 1]))) {
      value.lastIndex = index;
      const match = value.exec(code);
      if (match) {
        index = value.lastIndex;
        kind = /[-0-9]/.test(code[start]) ? 'number' : 'keyword';
      }
    }
    if (!kind) {
      if (index === start) index += 1;
      continue;
    }
    tokens.push({ start, end: index, kind });
    if (tokens.length > maxHighlightTokens) return null;
  }
  return tokens;
}

// This is coloring, not an XML parser. Every fragment is rendered by React as
// text, and incomplete markup remains visible without being interpreted.
function highlightXml(code: string): Token[] | null {
  const tokens: Token[] = [];
  const name = /[\p{L}_:][\p{L}\p{N}_.:-]*/uy;
  let index = 0;
  let inTag = false;
  const add = (start: number, end: number, kind: TokenKind) => {
    tokens.push({ start, end, kind });
    return tokens.length <= maxHighlightTokens;
  };
  while (index < code.length) {
    if (!inTag) {
      const start = code.indexOf('<', index);
      if (start < 0) break;
      if (code.startsWith('<!--', start) || code.startsWith('<![CDATA[', start)) {
        const comment = code.startsWith('<!--', start);
        const ending = comment ? '-->' : ']]>';
        const close = code.indexOf(ending, start + (comment ? 4 : 9));
        index = close < 0 ? code.length : close + ending.length;
        if (!add(start, index, comment ? 'comment' : 'string')) return null;
        continue;
      }
      index = start + 1;
      if (code[index] === '/' || code[index] === '?' || code[index] === '!') index += 1;
      name.lastIndex = index;
      const match = name.exec(code);
      if (match) {
        if (!add(index, name.lastIndex, 'name')) return null;
        index = name.lastIndex;
        inTag = true;
      }
      continue;
    }
    if (code[index] === '>') {
      inTag = false;
      index += 1;
    } else if (code[index] === '"' || code[index] === "'") {
      const start = index;
      const close = code.indexOf(code[index], index + 1);
      index = close < 0 ? code.length : close + 1;
      if (!add(start, index, 'string')) return null;
    } else {
      name.lastIndex = index;
      const match = name.exec(code);
      if (match) {
        if (!add(index, name.lastIndex, 'property')) return null;
        index = name.lastIndex;
      } else {
        index += 1;
      }
    }
  }
  return tokens;
}

function renderSource(code: string, mode: NonNullable<CodeBlockProps['syntax']>, lineNumbers: boolean) {
  const tokens =
    code.length > maxHighlightLength || mode === 'text'
      ? []
      : ((mode === 'xml' ? highlightXml(code) : mode === 'json' ? highlightJson(code) : highlightTsx(code)) ??
        []);
  if (!lineNumbers && tokens.length === 0) return { content: code, lines: 0 };

  let tokenIndex = 0;
  const renderRange = (start: number, end: number) => {
    const parts: React.ReactNode[] = [];
    let position = start;
    while (tokenIndex < tokens.length && tokens[tokenIndex].start < end) {
      const token = tokens[tokenIndex];
      if (token.end <= start) {
        tokenIndex += 1;
        continue;
      }
      const from = Math.max(start, token.start);
      const to = Math.min(end, token.end);
      if (position < from) parts.push(code.slice(position, from));
      parts.push(
        <span data-slot="code-token" className={`mp-code-${token.kind}`} key={from}>
          {code.slice(from, to)}
        </span>,
      );
      position = to;
      if (token.end <= end) tokenIndex += 1;
      else break;
    }
    if (position < end) parts.push(code.slice(position, end));
    return parts;
  };

  if (!lineNumbers) return { content: renderRange(0, code.length), lines: 0 };
  const lines: React.ReactNode[] = [];
  const breaks = /\r\n|\r|\n/g;
  let start = 0;
  let match: RegExpExecArray | null;
  const append = (end: number) => {
    const number = lines.length + 1;
    if (start === end) {
      // A painted empty final line keeps a trailing newline in a native text
      // selection. It has no source text, so hide the line number from AT.
      lines.push(
        <span
          data-slot="code-line"
          className="mp-code-line mp-code-line--empty"
          data-line={number}
          aria-hidden="true"
          key={start}
        />,
      );
    } else {
      lines.push(
        <span data-slot="code-line" className="mp-code-line" key={start}>
          <span
            data-slot="code-line-number"
            className="mp-code-line-number"
            data-line={number}
            aria-hidden="true"
          />
          {renderRange(start, end)}
        </span>,
      );
    }
    start = end;
  };
  while ((match = breaks.exec(code)) !== null) append(match.index + match[0].length);
  append(code.length);
  return { content: lines, lines: lines.length };
}

/** Display selectable source on a compact dark surface with a copy action. */
export function CodeBlock({
  code,
  label = 'TSX',
  language = 'en',
  syntax,
  wrap = false,
  lineNumbers = false,
}: CodeBlockProps) {
  const { superellipse } = useMotion();
  const mode = syntax ?? (label === 'Terminal' ? 'text' : 'tsx');
  const source = React.useMemo(() => renderSource(code, mode, lineNumbers), [code, mode, lineNumbers]);
  return (
    <div
      data-slot="code-block"
      className="mp-code-block mp:box-border mp:w-full mp:min-w-0 mp:overflow-hidden mp:text-body mp:bg-[var(--mp-code-bg,#21202c)] mp:text-[color:var(--mp-code-ink,#f0ecfc)]"
      style={cornerStyle(superellipse)}
    >
      <div
        data-slot="code-block-header"
        className="mp-code-label mp:flex mp:items-center mp:justify-between mp:gap-3"
      >
        <span data-slot="code-block-label">{label}</span>
        <CopyButton text={code} key={code} language={language} />
      </div>
      <pre
        data-slot="code-block-viewport"
        className="mp:m-0 mp:max-w-full mp:overflow-auto mp:p-5"
        tabIndex={0}
        aria-label={language === 'zh' ? label + ' 代码' : label + ' code'}
        data-mp-code-wrap={wrap ? '' : undefined}
      >
        <code
          data-slot="code-block-code"
          data-mp-code-lines={lineNumbers ? '' : undefined}
          style={
            lineNumbers
              ? ({
                  '--mp-code-gutter': `${Math.max(2, String(source.lines).length) + 2}ch`,
                } as React.CSSProperties)
              : undefined
          }
        >
          {source.content}
        </code>
      </pre>
    </div>
  );
}
