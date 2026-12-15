'use client';

import * as React from 'react';
import { Button } from './controls.js';
import { cornerStyle } from './corners.js';
import { useMotion } from './motion.js';

export interface CopyButtonProps {
  /** The exact string to place on the clipboard. */
  text: string;
  children?: React.ReactNode;
  className?: string;
  language?: 'en' | 'zh';
}

function CopyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m5 12 4 4L19 6" />
    </svg>
  );
}

/** Copy a string and report whether clipboard access succeeded. */
export function CopyButton({ text, children, className, language = 'en' }: CopyButtonProps) {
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
  return (
    <Button
      variant="ghost"
      size="compact"
      onClick={copy}
      className={['mp-copy-button', className].filter(Boolean).join(' ')}
      aria-live="polite"
    >
      {status === 'copied' ? <CheckIcon /> : <CopyIcon />}
      {status === 'copying'
        ? zh
          ? '正在复制…'
          : 'Copying…'
        : status === 'copied'
          ? zh
            ? '已复制'
            : 'Copied'
          : status === 'error'
            ? zh
              ? '请选择代码复制'
              : 'Select code to copy'
            : (children ?? (zh ? '复制' : 'Copy'))}
    </Button>
  );
}

export interface CodeBlockProps {
  /** Rendered as text and never executed. */
  code: string;
  /** Label shown above the code. Defaults to TSX. */
  label?: string;
  language?: 'en' | 'zh';
}

// Apply colors only. React renders each fragment as text, including HTML.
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
      <span className={`mp-code-${kind}`} key={index}>
        {part}
      </span>
    );
  });
}

/** Display selectable source on a compact dark surface with a copy action. */
export function CodeBlock({ code, label = 'TSX', language = 'en' }: CodeBlockProps) {
  const { superellipse } = useMotion();
  return (
    <div className="mp-code-block" style={cornerStyle(superellipse)}>
      <div className="mp-code-label">
        <span>{label}</span>
        <CopyButton text={code} key={code} language={language} />
      </div>
      <pre tabIndex={0} aria-label={language === 'zh' ? label + ' 代码' : label + ' code'}>
        <code>{label === 'Terminal' ? code : highlight(code)}</code>
      </pre>
    </div>
  );
}
