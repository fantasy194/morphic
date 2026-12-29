import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Icon,
  Button,
  CopyButton,
  MorphingPopover,
  RadioGroup,
  Tooltip,
  useMotion,
} from '@fantasy194/morphic';
import { useLocale, useText } from './commons';
import { preference, save } from './preferences';
import './appearance.css';

const palettes = [
  ['violet', 'Violet', '紫罗兰'],
  ['blue', 'Blue', '海蓝'],
  ['teal', 'Teal', '青绿'],
  ['aqua', 'Aqua', '水青'],
  ['cyan', 'Cyan', '青蓝'],
  ['amber', 'Amber', '琥珀'],
  ['rose', 'Rose', '玫瑰'],
  ['slate', 'Slate', '石板灰'],
] as const;

type Mode = 'light' | 'dark' | 'system';
interface Theme {
  palette: (typeof palettes)[number][0];
  mode: Mode;
}

function initialTheme(): Theme {
  const mode = preference('theme');
  const saved = preference('palette');
  return {
    mode: mode === 'dark' || mode === 'light' ? mode : 'system',
    palette: palettes.find(([id]) => id === saved)?.[0] ?? 'violet',
  };
}

function modeFor(mode: Mode, systemDark: boolean) {
  return mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
}

export function Appearance() {
  const t = useText();
  const locale = useLocale();
  const { reducedMotion } = useMotion();
  const [theme, setTheme] = useState(initialTheme);
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const scheme = modeFor(theme.mode, systemDark);
  const dark = scheme === 'dark';
  const intent = useRef(theme);
  const reveal = useRef<ViewTransition | null>(null);
  const modeControl = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const follow = () => setSystemDark(media.matches);
    follow();
    media.addEventListener('change', follow);
    return () => media.removeEventListener('change', follow);
  }, []);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.mpTheme = scheme;
    root.dataset.mpPalette = theme.palette;
  }, [scheme, theme.palette]);
  useEffect(() => {
    if (reducedMotion) reveal.current?.skipTransition();
    return () => reveal.current?.skipTransition();
  }, [reducedMotion]);

  function change(patch: Partial<Theme>, source: Element | null) {
    const next = { ...intent.current, ...patch };
    if (next.mode === intent.current.mode && next.palette === intent.current.palette) return;
    // Keep the most recent request even when another snapshot is still pending.
    intent.current = next;
    if (patch.mode) save('theme', next.mode);
    if (patch.palette) save('palette', next.palette);
    reveal.current?.skipTransition();
    const different = theme.palette !== next.palette || scheme !== modeFor(next.mode, systemDark);
    if (
      !different ||
      !source ||
      reducedMotion ||
      matchMedia('(forced-colors: active)').matches ||
      !document.startViewTransition
    ) {
      setTheme(next);
      return;
    }
    const { left, top, width, height } = source.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 2;
    const root = document.documentElement;
    let transition: ViewTransition;
    try {
      transition = document.startViewTransition(() => {
        if (next !== intent.current) return;
        root.style.setProperty('--wave-origin', `${x}px ${y}px`);
        root.style.setProperty('--wave-radius', `${radius}px`);
        root.setAttribute('data-theme-reveal', '');
        flushSync(() => setTheme(next));
      });
    } catch {
      // A browser can expose the API but decline the snapshot.
      setTheme(next);
      return;
    }
    reveal.current = transition;
    // Skipping the visual transition must never discard the selected theme.
    transition.ready.catch(() => {});
    const finish = () => {
      if (reveal.current !== transition) return;
      reveal.current = null;
      root.removeAttribute('data-theme-reveal');
      root.style.removeProperty('--wave-origin');
      root.style.removeProperty('--wave-radius');
    };
    transition.finished.then(finish, finish);
  }

  const modes = [
    { value: 'light', label: t('Light', '浅色') },
    { value: 'system', label: t('System', '跟随系统') },
    { value: 'dark', label: t('Dark', '深色') },
  ] as const;
  const label = t('Color theme', '配色主题');
  const shortcut = dark ? t('Light mode', '浅色模式') : t('Dark mode', '深色模式');
  return (
    <>
      <MorphingPopover
        align="center"
        triggerLabel={label}
        trigger={<Icon name="palette" size={19} />}
        title={label}
        closeLabel={t('Close theme settings', '关闭配色设置')}
      >
        <div className="appearance">
          <div className="appearance-modes" ref={modeControl}>
            <RadioGroup
              segmented
              label={t('Appearance', '明暗模式')}
              value={theme.mode}
              items={modes}
              onValueChange={(mode) => {
                // Pointer activation doesn't always move focus to the radio.
                const index = modes.findIndex((item) => item.value === mode);
                const anchor = modeControl.current?.querySelectorAll('[role="radio"]')[index];
                change({ mode: modes[index].value }, anchor ?? modeControl.current);
              }}
            />
          </div>
          <div className="appearance-swatches" role="group" aria-label={t('Palette', '色板')}>
            {palettes.map(([id, en, zh]) => (
              <Button
                key={id}
                variant="ghost"
                size="compact"
                aria-pressed={id === theme.palette}
                onClick={(event) => change({ palette: id }, event.currentTarget)}
              >
                <span className="appearance-swatch" data-mp-palette={id} aria-hidden="true">
                  {id === theme.palette && <Icon name="check" size={13} />}
                </span>
                {t(en, zh)}
              </Button>
            ))}
          </div>
          <CopyButton language={locale} text={`data-mp-theme="${scheme}" data-mp-palette="${theme.palette}"`}>
            {t('Copy theme attributes', '复制主题属性')}
          </CopyButton>
        </div>
      </MorphingPopover>
      <Tooltip content={shortcut}>
        <Button
          size="compact"
          iconLabel={shortcut}
          onClick={(event) =>
            change(
              { mode: modeFor(intent.current.mode, systemDark) === 'dark' ? 'light' : 'dark' },
              event.currentTarget,
            )
          }
        >
          {dark ? <Icon name="sun" size={19} /> : <Icon name="moon" size={18} />}
        </Button>
      </Tooltip>
    </>
  );
}
