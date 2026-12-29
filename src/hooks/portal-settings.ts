import * as React from 'react';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

const tokens = [
  '--mp-corner-k',
  '--mp-corner-scale',
  '--mp-radius',
  '--mp-font',
  '--mp-heading-font',
  '--mp-control-font',
  '--mp-number-font',
  '--mp-code-font',
  '--mp-bg',
  '--mp-panel',
  '--mp-floating',
  '--mp-floating-border',
  '--mp-surface',
  '--mp-track',
  '--mp-line',
  '--mp-text',
  '--mp-muted',
  '--mp-accent',
  '--mp-accent-ink',
  '--mp-primary',
  '--mp-primary-ink',
  '--mp-soft',
  '--mp-focus',
  '--mp-danger',
  '--mp-ink',
  '--mp-success',
  '--mp-motion',
  '--mp-motion-ink',
  '--mp-code-bg',
  '--mp-code-ink',
  '--mp-code-label',
  '--mp-code-focus',
  '--mp-focus-size',
  '--mp-focus-span',
  '--mp-focus-wash',
  '--mp-focus-time',
  '--mp-focus-width',
  '--mp-focus-gap',
  '--mp-focus-halo',
  '--mp-feedback',
  '--mp-feedback-duration',
  '--mp-feedback-ease',
  '--mp-feedback-motion',
] as const;

interface Settings {
  theme?: string;
  dir?: 'rtl' | 'ltr';
  style: Partial<Record<(typeof tokens)[number], string>> & { colorScheme?: string };
}

/** Keep a portal in the same local colors, focus and feedback scope as its source. */
export function usePortalSettings(sourceRef: React.RefObject<HTMLElement | null>, open: boolean) {
  const [settings, setSettings] = React.useState<Settings>({ style: {} });
  const current = React.useRef(settings);
  useLayout(() => {
    const source = sourceRef.current;
    if (!open || !source) return;

    const update = () => {
      const computed = getComputedStyle(source);
      const dir = computed.direction === 'rtl' ? 'rtl' : 'ltr';
      const theme = source.closest('[data-mp-theme]')?.getAttribute('data-mp-theme') ?? undefined;
      // A token can contain light-dark(), whose result is resolved where it is
      // used. Preserve the source's scheme alongside the inherited values.
      const style: Settings['style'] = { colorScheme: computed.colorScheme };
      for (const name of tokens) {
        const value = computed.getPropertyValue(name).trim();
        if (value) style[name] = value;
        // A local reset must follow the popup, too. Otherwise the portal
        // destination can leak a document-level brand or type role into it.
        else if (name === '--mp-primary' || name === '--mp-primary-ink' || name.endsWith('-font'))
          style[name] = 'initial';
      }
      const previous = current.current;
      if (
        previous.theme === theme &&
        previous.dir === dir &&
        previous.style.colorScheme === style.colorScheme &&
        tokens.every((name) => previous.style[name] === style[name])
      )
        return;
      const next: Settings = { theme, style, dir };
      current.current = next;
      setSettings(next);
    };

    update();
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(update);
    for (let node: Element | null = source; node; node = node.parentElement) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: [
          'dir',
          'data-mp-theme',
          'data-mp-palette',
          'data-mp-feedback-reduced',
          'data-mp-reduced-motion',
          'data-mp-reduced',
          'style',
          'class',
        ],
      });
    }
    const preferences =
      typeof window.matchMedia === 'function'
        ? [
            window.matchMedia('(prefers-reduced-motion: reduce)'),
            window.matchMedia('(prefers-color-scheme: dark)'),
            window.matchMedia('(forced-colors: active)'),
          ]
        : [];
    for (const query of preferences) query.addEventListener('change', update);
    return () => {
      observer.disconnect();
      for (const query of preferences) query.removeEventListener('change', update);
    };
  }, [open, sourceRef]);

  return { theme: settings.theme, dir: settings.dir, style: settings.style as React.CSSProperties };
}
