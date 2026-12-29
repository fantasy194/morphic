import { useState } from 'react';
import {
  Button,
  CodeBlock,
  CopyButton,
  Icon,
  Link,
  MorphicProvider,
  RadioGroup,
  Select,
  Slider,
  Surface,
  Switch,
  Tooltip,
  useMotion,
  type MorphicMode,
  type MorphicPalette,
} from '@fantasy194/morphic';
import { install, route, useLocale, useText } from './commons';
import { Demo } from './demo';
import { components } from './component-index';
import { palettes } from './palettes';
import Playlist from './recipes/Playlist';
import playlistSource from './recipes/Playlist.tsx?raw';
import ExampleCode from './example-code';
import './studio.css';

const initial = {
  palette: 'teal' as MorphicPalette,
  mode: 'light' as MorphicMode,
  compact: false,
  reduce: false,
  curve: 3.5,
};

// Only include catalog identifiers and presentation options. Drafts, input
// values, location.search and local browser preferences are never serialized.
function readPreset(value: string) {
  const [name, query] = value.split('?', 2);
  const params = new URLSearchParams(query);
  const palette = palettes.find(([id]) => id === params.get('palette'))?.[0] ?? initial.palette;
  const mode = params.get('mode');
  const curve = Number(params.get('curve'));
  return {
    sample: components.some((item) => item.examples.some((example) => example.name === name))
      ? name
      : 'Playlist',
    settings: {
      palette,
      mode: mode === 'dark' || mode === 'system' ? mode : initial.mode,
      compact: params.get('density') === 'compact',
      reduce: params.get('motion') === 'reduce',
      curve: curve >= 2 && curve <= 5 ? Math.round(curve * 10) / 10 : initial.curve,
    },
  };
}

function previewLink(sample: string, options: typeof initial) {
  const params = new URLSearchParams();
  if (options.palette !== initial.palette) params.set('palette', options.palette);
  if (options.mode !== initial.mode) params.set('mode', options.mode);
  if (options.compact) params.set('density', 'compact');
  if (options.reduce) params.set('motion', 'reduce');
  if (options.curve !== initial.curve) params.set('curve', String(options.curve));
  return (
    location.origin +
    location.pathname +
    '#/showcase/studio/' +
    sample +
    (params.size ? '?' + params.toString() : '')
  );
}

export default function Studio({ preset = '' }: { preset?: string | undefined }) {
  const t = useText();
  const locale = useLocale();
  const [start] = useState(() => readPreset(preset));
  const [settings, setSettings] = useState<typeof initial>(start.settings);
  const [sample, setSample] = useState(start.sample);
  const [version, setVersion] = useState(0);
  const [file, setFile] = useState('scope');
  const { palette, mode, compact, reduce, curve } = settings;
  const { reducedMotion } = useMotion();
  const density = compact ? 'compact' : 'default';
  const update = (change: Partial<typeof initial>) => setSettings((current) => ({ ...current, ...change }));
  const modes = [
    { value: 'light', label: t('Light', '浅色') },
    { value: 'system', label: t('System', '跟随系统') },
    { value: 'dark', label: t('Dark', '深色') },
  ] as const;
  const choices = [
    { value: 'Playlist', label: t('Playlist settings', '歌单设置') },
    ...components.flatMap((component) =>
      component.examples.map((entry) => ({
        value: entry.name,
        label: component.label + (entry.example ? ' · ' + t(entry.example.en, entry.example.zh) : ''),
        searchTerms: [entry.name, component.group, component.groupZh, entry.description, entry.zh],
      })),
    ),
  ];
  const isPlaylist = sample === 'Playlist';
  const path = './examples/' + sample + '.tsx';
  const scope = [
    "import { MorphicProvider } from '@fantasy194/morphic';",
    "import '@fantasy194/morphic/styles.css';",
    "import Example from './Example';",
    '',
    'export default function Preview() {',
    '  return (',
    '    <MorphicProvider',
    `      palette="${palette}"`,
    `      mode="${mode}"`,
    `      density="${density}"`,
    `      motion={{ superellipse: ${curve}, reducedMotion: ${reduce} }}`,
    '    >',
    `      <Example locale="${locale}" />`,
    '    </MorphicProvider>',
    '  );',
    '}',
  ].join('\n');
  return (
    <article className="studio">
      <header className="page-heading">
        <div>
          <h1>{t('Component studio', '组件工作台')}</h1>
          <p>
            {t(
              'Try a theme on a working example, then copy its settings.',
              '在真实示例上调整主题、控件密度和动效，复制配置即可复用。',
            )}
          </p>
        </div>
        <div className="site:flex site:flex-wrap site:items-center site:gap-3">
          <CopyButton
            text={previewLink(sample, settings)}
            language={locale}
            errorLabel={t('Could not copy link', '链接复制失败')}
          >
            {t('Copy preview link', '复制预览链接')}
          </CopyButton>
          <Link variant="plain" href="#/showcase" endIcon={<Icon name="arrow-right" size={16} />}>
            {t('Playlist explorer', '切换歌单')}
          </Link>
        </div>
      </header>
      <div className="studio-workbench site:grid site:min-w-0 site:gap-5">
        <MorphicProvider
          palette={palette}
          mode={mode}
          density={density}
          motion={{ superellipse: curve, reducedMotion: reduce }}
          className="studio-stage site:flex site:min-w-0 site:flex-col"
          role="region"
          aria-label={t('Live preview', '即时预览')}
        >
          <div className="studio-toolbar site:flex site:items-end site:justify-between site:gap-3">
            <Select
              label={t('Example', '预览示例')}
              className="site:min-w-0 site:w-full site:max-w-80"
              size="compact"
              searchable
              messages={{
                search: t('Search examples', '搜索示例'),
                empty: t('No matches', '没有匹配的示例'),
              }}
              value={sample}
              onValueChange={(value) => {
                setSample(value);
                setFile('scope');
              }}
              items={choices}
            />
            <Tooltip content={t('Reset example', '重置示例')}>
              <Button
                size="compact"
                iconLabel={t('Reset example', '重置示例')}
                onClick={() => setVersion((n) => n + 1)}
              >
                <Icon name="rotate-ccw" size={17} />
              </Button>
            </Tooltip>
          </div>
          <div className="studio-canvas site:flex site:min-w-0 site:grow site:items-center site:justify-center">
            {isPlaylist ? (
              <Surface className="studio-playlist site:w-full site:min-w-0" radius={24}>
                <Playlist key={version} locale={locale} />
              </Surface>
            ) : (
              <Surface radius={20} className="preview studio-example">
                <Demo key={sample + version} name={sample} />
              </Surface>
            )}
          </div>
        </MorphicProvider>
        <Surface
          as="aside"
          className="studio-inspector site:grid site:content-start site:gap-6"
          radius={20}
          aria-label={t('Preview settings', '预览设置')}
        >
          <div className="site:flex site:items-center site:justify-between site:gap-2">
            <h2>{t('Material', '材质')}</h2>
            <Button variant="ghost" size="compact" onClick={() => setSettings(initial)}>
              <Icon name="rotate-ccw" size={14} /> {t('Reset', '重置参数')}
            </Button>
          </div>
          <div className="site:grid site:gap-3">
            <div className="site:flex site:items-center site:justify-between site:text-body site:font-semibold">
              {t('Palette', '主题色')}
              <span className="site:text-muted-foreground">
                {palettes.map(([id, en, zh]) => (id === palette ? t(en, zh) : null))}
              </span>
            </div>
            <div
              className="studio-palette site:grid"
              role="group"
              aria-label={t('Preview palette', '预览色板')}
            >
              {palettes.map(([id, en, zh]) => (
                <Tooltip key={id} content={t(en, zh)}>
                  <Button
                    variant="ghost"
                    size="compact"
                    iconLabel={t(en, zh)}
                    aria-pressed={id === palette}
                    onClick={() => update({ palette: id })}
                  >
                    <span data-mp-palette={id} aria-hidden="true">
                      {id === palette && <Icon name="check" size={15} />}
                    </span>
                  </Button>
                </Tooltip>
              ))}
            </div>
          </div>
          <RadioGroup
            label={t('Preview appearance', '预览明暗模式')}
            value={mode}
            segmented
            onValueChange={(value) => update({ mode: modes.find((item) => item.value === value)!.value })}
            items={[...modes]}
          />
          <div className="studio-density site:flex site:flex-wrap site:items-center site:justify-between site:gap-3 site:text-body site:font-semibold">
            <span>{t('Density', '控件密度')}</span>
            <RadioGroup
              segmented
              size="compact"
              label={t('Control density', '控件密度')}
              value={density}
              onValueChange={(value) => update({ compact: value === 'compact' })}
              items={[
                { value: 'default', label: t('Default', '默认') },
                { value: 'compact', label: t('Compact', '紧凑') },
              ]}
            />
          </div>
          <Slider
            label={t('Superellipse', '超椭圆')}
            min={2}
            max={5}
            step={0.1}
            value={curve}
            formatValue={(value) => value.toFixed(1)}
            onValueChange={(value) => update({ curve: value })}
          />
          <Switch
            label={t('Reduce motion', '减少动效')}
            checked={reduce}
            aria-describedby="studio-motion-help"
            onCheckedChange={(value) => update({ reduce: value })}
          />
          <p id="studio-motion-help" className="site:text-label">
            {reducedMotion
              ? t(
                  'Motion is reduced by the page or system. This switch sets the preview preference; copied settings and links exclude external preferences.',
                  '页面或系统已减少动效。此开关设置预览偏好；复制的配置与链接不包含外部偏好。',
                )
              : t(
                  'Only this preview changes. Explicit control sizes take precedence.',
                  '设置只影响当前预览。单个控件指定的尺寸优先。',
                )}
          </p>
        </Surface>
      </div>
      <div className="source-bar site:flex-wrap">
        <RadioGroup
          segmented
          label={t('Source files', '源文件')}
          value={file}
          onValueChange={setFile}
          items={[
            { value: 'scope', label: t('Settings', '主题配置') },
            { value: 'example', label: 'Example.tsx' },
            { value: 'registry', label: t('Install', '安装') },
          ]}
        />
        <Link
          variant="plain"
          href={route(isPlaylist ? 'MorphicProvider' : sample)}
          endIcon={<Icon name="arrow-right" size={15} />}
        >
          {isPlaylist ? 'MorphicProvider' : t('Component reference', '组件文档')}
        </Link>
      </div>
      {file === 'scope' ? (
        <CodeBlock code={scope} label="Preview.tsx" language={locale} />
      ) : file === 'registry' && isPlaylist ? (
        <section className="site:grid site:min-w-0 site:gap-4 site:text-body" aria-label={t('Install source', '安装源码')}>
          <p>
            {t(
              'This example uses the npm package. Install it, then keep Example.tsx and Preview.tsx in the same folder. Both snippets include the stylesheet; keep one import in your app.',
              '此示例使用 npm 包。安装后将 Example.tsx 与 Preview.tsx 放在同一目录。两个示例均包含样式导入，在应用中保留一处即可。',
            )}
          </p>
          <CodeBlock language={locale} label="Terminal" syntax="text" code={install} />
          <CodeBlock language={locale} label="Styles" code="import '@fantasy194/morphic/styles.css';" />
        </section>
      ) : isPlaylist ? (
        <CodeBlock code={playlistSource.trimEnd()} label="Example.tsx" language={locale} />
      ) : (
        <ExampleCode file={path} install={file === 'registry'} />
      )}
    </article>
  );
}
