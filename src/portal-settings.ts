import * as React from 'react';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

const tokens = [
  '--mp-focus',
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
  style: Partial<Record<(typeof tokens)[number], string>>;
}

/** Keep a portal in the same local theme, focus and feedback scope as its source. */
export function usePortalSettings(sourceRef: React.RefObject<HTMLElement | null>, open: boolean) {
  const [settings, setSettings] = React.useState<Settings>({ style: {} });
  useLayout(() => {
    const source = sourceRef.current;
    if (!open || !source) return;

    const update = () => {
      const computed = getComputedStyle(source);
      const theme = source.closest('[data-mp-theme]')?.getAttribute('data-mp-theme') ?? undefined;
      const style: Settings['style'] = {};
      for (const name of tokens) {
        const value = computed.getPropertyValue(name).trim();
        if (value) style[name] = value;
      }
      setSettings((previous) =>
        previous.theme === theme && tokens.every((name) => previous.style[name] === style[name])
          ? previous
          : { theme, style },
      );
    };

    update();
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(update);
    for (let node: Element | null = source; node; node = node.parentElement) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: [
          'data-mp-theme',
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
            window.matchMedia('(forced-colors: active)'),
          ]
        : [];
    for (const query of preferences) query.addEventListener('change', update);
    return () => {
      observer.disconnect();
      for (const query of preferences) query.removeEventListener('change', update);
    };
  }, [open, sourceRef]);

  return { theme: settings.theme, style: settings.style as React.CSSProperties };
}
