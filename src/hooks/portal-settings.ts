import * as React from 'react';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

const tokens = [
  '--mp-corner-k',
  '--mp-corner-scale',
  '--mp-radius',
  '--mp-stroke-width',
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
    const view = source.ownerDocument.defaultView;
    if (!view) return;

    const update = () => {
      const computed = view.getComputedStyle(source);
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
        else if (
          name === '--mp-floating-border' ||
          name === '--mp-primary' ||
          name === '--mp-primary-ink' ||
          name.endsWith('-font')
        )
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
    // Styles can change without an attribute mutation: viewport media queries
    // and container queries also affect the source while a popup is open.
    // Coalesce all such changes into one read per frame and watch only query
    // containers in the source's ancestor chain.
    let frame = 0;
    let containersDirty = false;
    let containers = new Set<Element>();
    const resize =
      typeof view.ResizeObserver === 'undefined' ? null : new view.ResizeObserver(() => schedule());
    const syncContainers = () => {
      if (!resize) return;
      const next = new Set<Element>();
      for (let node = source.parentElement; node; node = node.parentElement) {
        const type = view.getComputedStyle(node).containerType;
        if (type && type !== 'normal') next.add(node);
      }
      for (const node of containers) if (!next.has(node)) resize.unobserve(node);
      for (const node of next) if (!containers.has(node)) resize.observe(node);
      containers = next;
    };
    const schedule = (refreshContainers = false) => {
      containersDirty ||= refreshContainers;
      if (frame) return;
      frame = view.requestAnimationFrame(() => {
        frame = 0;
        if (containersDirty) {
          containersDirty = false;
          syncContainers();
        }
        update();
      });
    };
    syncContainers();
    const observer =
      typeof view.MutationObserver === 'undefined'
        ? null
        : new view.MutationObserver((records) =>
            schedule(records.some((record) => record.target !== source)),
          );
    for (let node: Element | null = source; node; node = node.parentElement) {
      observer?.observe(node, {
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
    const onResize = () => schedule(true);
    view.addEventListener('resize', onResize);
    const preferences =
      typeof view.matchMedia === 'function'
        ? [
            view.matchMedia('(prefers-reduced-motion: reduce)'),
            view.matchMedia('(prefers-color-scheme: dark)'),
            view.matchMedia('(forced-colors: active)'),
          ]
        : [];
    const onPreference = () => schedule(true);
    for (const query of preferences) query.addEventListener('change', onPreference);
    return () => {
      observer?.disconnect();
      resize?.disconnect();
      view.removeEventListener('resize', onResize);
      view.cancelAnimationFrame(frame);
      for (const query of preferences) query.removeEventListener('change', onPreference);
    };
  }, [open, sourceRef]);

  return { theme: settings.theme, dir: settings.dir, style: settings.style as React.CSSProperties };
}
