import { useLayoutEffect, useRef, useState } from 'react';
import {
  Icon,
  Button,
  CodeBlock,
  Link,
  Navigation,
  Input,
  Surface,
  MotionProvider,
  RadioGroup,
  Skeleton,
  ScrollArea,
  ScrollEdges,
  Select,
  Switch,
  useMotion,
} from '@fantasy194/morphic';
import { useLocale, install, installGit, route, title, useText } from './commons';
import { Demo } from './demo';
import { LazyContent, lazyPage } from './lazy-content';
import ExampleCode from './example-code';
import {
  componentFor,
  components,
  componentTitle,
  groups,
  searchComponents,
  type Entry,
} from './component-index';
import registryGuide from '../docs/registry.md?raw';
import quickstart from '../docs/getting-started.md?raw';
import browserExample from '../docs/cdn.html?raw';

const slowable = new Set([
  'ContentTransition',
  'TextTransition',
  'Badge',
  'BadgeAnchor',
  'MorphicTimeline',
  'SplitPane',
  'Calendar',
  'CalendarRange',
  'CalendarMultiple',
  'CalendarDateTime',
  'CalendarTime',
  'CalendarQuick',
  'CalendarInline',
  'Button',
  'MagneticButton',
  'Navigation',
  'Slider',
  'LiquidInput',
  'InputActions',
  'InputLoading',
  'InputCompact',
  'InputGroup',
  'ButtonVariants',
  'MorphicProvider',
  'FluidSearch',
  'LiquidTokens',
  'MagneticStepper',
  'AdaptiveValidation',
  'AIComposer',
  'MorphicTable',
  'MorphicCheckbox',
  'MorphicCell',
  'MorphicFilter',
  'MorphicProgress',
  'MorphicPagination',
  'MorphicContextMenu',
  'MetaballLoader',
  'MorphingPopover',
  'Select',
  'ChatComposer',
  'FilterChips',
  'GooeyDraggable',
  'GooeyTabs',
  'LiquidMenu',
  'LiquidSlider',
  'LiquidTransition',
  'SegmentedControl',
  'RadioGroupCompact',
  'SourceToast',
  'SourceToastSingle',
  'FusionPair',
  'FusionField',
  'SharedElement',
  'Switch',
  'SwitchCompact',
  'Stagger',
  'RollingNumber',
]);
const transfers = [
  { name: 'SegmentedControl', purpose: 'Choose one option', zh: '分段单选' },
  { name: 'GooeyTabs', purpose: 'Switch panels', zh: '切换面板' },
  { name: 'SharedElement', purpose: 'Move across layouts', zh: '跨容器移动' },
];
// Directory and guide readers do not need every recipe, source file or API declaration.
const Families = lazyPage(() => import('./families'));
const loadApi = () => import('./api-code');

type Collection = 'inputs' | 'data';
type ReferenceProps = {
  guide?: InstallationMethod;
  current?: Entry;
  collection?: Collection;
  reduce: boolean;
  setReduce: (value: boolean) => void;
};

function useCollections() {
  const t = useText();
  return [
    {
      value: 'inputs',
      label: 'Morphic Input',
      href: route('inputs'),
      collectionIcon: 'text-cursor-input' as const,
      description: t(
        'Compare six ways to enter, validate and move text.',
        '对比六种输入、校验与文本转移方式。',
      ),
    },
    {
      value: 'data',
      label: 'Morphic Data',
      href: route('data'),
      collectionIcon: 'table-2' as const,
      description: t('Filter, group and edit a table of project tasks.', '在项目任务表中筛选、分组和编辑。'),
    },
  ];
}

export default function Reference({ guide, current, collection, reduce, setReduce }: ReferenceProps) {
  if (guide) return <Guide method={guide} />;
  if (collection)
    return <Families key={collection} page={collection} reduce={reduce} setReduce={setReduce} />;
  return current ? <Components current={current} /> : <Directory />;
}

function useIndex() {
  const t = useText();
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const match = (...values: string[]) => values.join(' ').toLowerCase().includes(query);
  const collections = useCollections();
  const families = collections.filter(({ value, label }) =>
    match(value, label, value === 'inputs' ? '输入' : '数据'),
  );
  const results = searchComponents(query);
  const clear = () => setSearch('');
  function jump(name: string) {
    window.location.hash = name === 'all' ? '#/components' : route(name);
    clear();
  }
  const label = t('Search components', '搜索组件');
  const searchField = (
    <Input
      clearable
      type="search"
      label={label}
      hideLabel
      clearLabel={t('Clear search', '清空搜索')}
      placeholder={label}
      value={search}
      onValueChange={setSearch}
      onKeyDown={(e) => {
        const first = results[0]?.example.name ?? families[0]?.value;
        if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229 && first) {
          e.preventDefault();
          e.currentTarget.blur();
          jump(first);
        }
      }}
    />
  );
  const empty = !results.length && !families.length && (
    <p role="status">{t('No matching components.', '没有匹配的组件。')}</p>
  );
  return { searchField, families, collections, results, empty, clear, jump, query };
}

function IndexGroups({
  results,
  value,
  onNavigate,
}: {
  results: ReturnType<typeof searchComponents>;
  value?: string;
  onNavigate?: () => void;
}) {
  const t = useText();
  return (
    <>
      {groups.map(([group, zh]) => {
        const items = results.filter(({ component }) => component.group === group);
        if (!items.length) return null;
        const label = t(group, zh);
        return (
          <div key={group} className="nav-section">
            {value ? <strong>{label}</strong> : <h2>{label}</h2>}
            <Navigation
              orientation="vertical"
              label={label}
              value={value}
              onNavigate={onNavigate}
              items={items.map(({ component, example }) => {
                const count = component.examples.length;
                const matched = example.family && example.example;
                return {
                  value: component.name,
                  href: route(example.name),
                  label: (
                    <span className="index-entry">
                      <span lang="en">{component.label}</span>
                      {matched ? (
                        <span className="example-note">{t(matched.en, matched.zh)}</span>
                      ) : !value && count > 1 ? (
                        <span className="example-note example-count" aria-hidden="true">
                          {t(`${count} examples`, `${count} 个示例`)}
                        </span>
                      ) : null}
                    </span>
                  ),
                };
              })}
            />
          </div>
        );
      })}
    </>
  );
}

function Directory() {
  const t = useText();
  const { searchField, families, results, empty } = useIndex();
  return (
    <div className="directory">
      <header className="page-heading">
        <h1>{t('Components', '组件')}</h1>
        <div className="site:flex site:min-w-0 site:flex-wrap site:items-center site:gap-x-6 site:gap-y-3">
          <Link variant="plain" href="#/showcase/studio" endIcon={<Icon name="arrow-right" size={16} />}>
            {t('Component studio', '组件工作台')}
          </Link>
          {searchField}
        </div>
      </header>
      {families.length > 0 && (
        <section className="collections" aria-label={t('Collections', '组件系列')}>
          {families.map(({ value, label, href, collectionIcon, description }) => (
            <Link key={value} variant="plain" href={href}>
              <Surface>
                <Icon name={collectionIcon} size={24} />
                <div>
                  <h2 lang="en">{label}</h2>
                  <p>{description}</p>
                </div>
                <Icon name="arrow-right" size={20} aria-hidden />
              </Surface>
            </Link>
          ))}
        </section>
      )}
      {empty}
      <div className="directory-index">
        <IndexGroups results={results} />
      </div>
    </div>
  );
}

export function Components({ current }: { current: Entry }) {
  const t = useText();
  const component = componentFor(current);
  const { searchField, results, families, collections, clear, jump, empty, query } = useIndex();
  const [mode, setMode] = useState('example');
  const [replay, setReplay] = useState(0);
  const [slow, setSlow] = useState(false);
  const { stiffness, reducedMotion } = useMotion();
  const showSlow = slowable.has(current.name) && !reducedMotion;
  const list = useRef<HTMLDivElement>(null);
  const [exampleTrack, setExampleTrack] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const active = query ? null : node.querySelector<HTMLElement>('a[aria-current="page"]');
    let frame = 0;
    let hadViewport = node.clientHeight > 0;
    function reveal(force = false) {
      frame = 0;
      if (!node) return;
      const before = node.getBoundingClientRect();
      const oldLink = active?.getBoundingClientRect();
      // Do not pull the index back to the current route if someone has
      // deliberately scrolled elsewhere to browse it.
      const keepVisible =
        force || !!(oldLink && oldLink.top >= before.top + 8 && oldLink.bottom <= before.bottom - 8);
      // Before the sticky sidebar reaches its top inset, its natural top can
      // be lower than 22px. Limit the scrollport to the space actually visible.
      const available = Math.max(0, Math.floor(window.innerHeight - Math.max(0, before.top) - 8));
      const maxHeight = `${available}px`;
      if (node.style.maxHeight !== maxHeight) node.style.maxHeight = maxHeight;
      const hasViewport = node.clientHeight > 0;
      const becameVisible = !hadViewport && hasViewport;
      hadViewport = hasViewport;
      if (!active || (!keepVisible && !becameVisible) || !hasViewport) return;
      const box = node.getBoundingClientRect();
      const link = active.getBoundingClientRect();
      const top = Math.max(box.top + 18, 8);
      const bottom = Math.min(box.bottom - 18, window.innerHeight - 8);
      if (bottom <= top) return;
      if (link.top < top || link.bottom > bottom)
        node.scrollTop += link.top - top - (bottom - top - link.height) / 2;
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(() => reveal());
    }
    reveal(true);
    const observer = new ResizeObserver(schedule);
    observer.observe(node);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule);
    };
  }, [component, query]);
  const all = { value: 'all', label: t('All components', '全部组件'), href: '#/components' };
  const onNavigate = () => {
    clear();
    setMode('example');
  };
  const index = components.indexOf(component);
  const previous = components[(index - 1 + components.length) % components.length];
  const next = components[(index + 1) % components.length];
  const file = `./examples/${current.name}.tsx`;
  const apiName = current.component ?? current.name;

  return (
    <div className="reference">
      <aside className="sidebar" aria-label={t('Component index', '组件目录')}>
        {searchField}
        <ScrollArea
          label={t('Component links', '组件链接')}
          viewportRef={list}
          viewportProps={{ className: 'links', tabIndex: -1 }}
        >
          {(!query || families.length > 0) && (
            <Navigation
              className="nav-section"
              orientation="vertical"
              label={t('Collections', '组件系列')}
              items={query ? families : [all, ...families]}
              onNavigate={onNavigate}
            />
          )}
          <IndexGroups results={results} value={component.name} onNavigate={onNavigate} />
          {empty}
        </ScrollArea>
      </aside>
      <article className="detail">
        <Select
          className="mobile-jump"
          value={component.name}
          label={t('Choose a component', '选择组件')}
          onValueChange={(value) => {
            jump(value);
            setMode('example');
          }}
          items={[all, ...collections, ...components.map(({ name, label }) => ({ value: name, label }))]}
        />
        <header>
          <h1 lang="en">{component.label}</h1>
          {component.examples.length > 1 && (
            <div className="example-strip">
              <RadioGroup
                ref={setExampleTrack}
                segmented
                className="example-switch"
                label={t('Choose an example', '选择示例')}
                value={current.name}
                onValueChange={jump}
                items={component.examples.map(({ name, example }) => ({
                  value: name,
                  label: example ? t(example.en, example.zh) : title(name),
                }))}
              />
              <ScrollEdges viewport={exampleTrack} orientation="horizontal" />
            </div>
          )}
          <p aria-live="polite">{t(current.description, current.zh)}</p>
        </header>
        <div className="preview-bar">
          <h2>{t('Preview', '实时预览')}</h2>
          {showSlow && (
            <Switch
              size="compact"
              checked={slow}
              onCheckedChange={setSlow}
              label={t('Slow motion', '慢放')}
            />
          )}
          <Link
            variant="plain"
            className="open-studio site:text-label site:font-semibold"
            href={'#/showcase/studio/' + current.name}
            aria-label={t('Open in studio', '在工作台中打开')}
            startIcon={<Icon name="sliders-horizontal" size={15} />}
          >
            <span>{t('Open in studio', '在工作台中打开')}</span>
          </Link>
          <Button
            variant="ghost"
            size="compact"
            className="reset"
            aria-label={t('Reset example', '重置示例')}
            onClick={() => setReplay((n) => n + 1)}
          >
            <Icon name="rotate-ccw" size={14} />
            <span>{t('Reset example', '重置示例')}</span>
          </Button>
        </div>
        <Surface radius={16} className="preview">
          <MotionProvider stiffness={showSlow && slow ? stiffness / 9 : stiffness}>
            <Demo key={current.name + replay} name={current.name} />
          </MotionProvider>
        </Surface>
        {(current.group === 'Morphic Data' || current.collection === 'data') && (
          <Link
            variant="plain"
            className="family-link"
            href="#/components/data"
            endIcon={<Icon name="arrow-right" size={16} />}
          >
            {t('Open the project task table', '打开项目任务表')}
          </Link>
        )}
        {(current.collection === 'inputs' || component.id === 'Input' || component.id === 'Composer') && (
          <Link
            variant="plain"
            className="family-link"
            href="#/components/inputs"
            endIcon={<Icon name="arrow-right" size={16} />}
          >
            {t('Compare all six input patterns', '对比六种输入交互')}
          </Link>
        )}
        {transfers.some(({ name }) => name === current.name) && (
          <nav className="transfer-links" aria-label={t('Shared motion', '同系列转场')}>
            {transfers.map(({ name, purpose, zh }) => (
              <Link
                variant="plain"
                key={name}
                href={route(name)}
                aria-current={name === current.name ? 'page' : undefined}
              >
                <span>{t(purpose, zh)}</span>
                {componentTitle(name)}
              </Link>
            ))}
          </nav>
        )}
        <div className="source-bar">
          <RadioGroup
            segmented
            label={t('Reference', '参考资料')}
            value={mode}
            onValueChange={setMode}
            items={[
              { value: 'example', label: t('Example', '示例代码') },
              { value: 'api', label: 'API' },
              { value: 'registry', label: t('Install', '安装') },
            ]}
          />
          <Link
            variant="plain"
            href={`./docs/components/${component.id}.md`}
            endIcon={<Icon name="arrow-up-right" size={15} />}
            target="_blank"
            rel="noreferrer"
          >
            Markdown
          </Link>
        </div>
        {mode === 'api' ? (
          <LazyContent
            load={loadApi}
            fallback={<Skeleton shape="rect" style={{ width: '100%', height: 220 }} />}
          >
            {({ default: ApiCode }) => <ApiCode name={apiName} />}
          </LazyContent>
        ) : (
          <ExampleCode file={file} install={mode === 'registry'} />
        )}
        <div className="next-prev">
          <Link
            variant="plain"
            href={route(previous.name)}
            startIcon={<Icon name="chevron-left" size={15} />}
          >
            {previous.label}
          </Link>
          <Link variant="plain" href={route(next.name)} endIcon={<Icon name="chevron-right" size={15} />}>
            {next.label}
          </Link>
        </div>
      </article>
    </div>
  );
}

const registryExample = registryGuide.split('```tsx')[1].split('```')[0].trim();
const demo = quickstart.split('## A controlled slider')[1].split('```tsx')[1].split('```')[0].trim();
const themeGuide = quickstart.split('## Theme')[1];
const preset = themeGuide.split('```html')[1].split('```')[0].trim();
const theme = themeGuide.split('```css')[1].split('```')[0].trim();

type InstallationMethod = 'npm' | 'git' | 'cdn' | 'registry';

function RegistryGuide() {
  const t = useText();
  const locale = useLocale();
  const registry = new URL('./r/', document.baseURI).href;
  const config = { registries: { '@morphic': registry + '{name}.json' } };
  return (
    <>
      <p>
        {t(
          'Add the @morphic namespace to the registries in your shadcn project’s components.json. Keep your current aliases and other registries.',
          '在 shadcn 项目的 components.json 中，将 @morphic 加到 registries。保留原有别名和其他来源。',
        )}
      </p>
      <CodeBlock language={locale} label="components.json" code={JSON.stringify(config, null, 2)} />
      <p>
        {t(
          'Install the source files you need. Review changes to shared files before overwriting them.',
          '按需安装组件源码。覆盖已有的共享文件前，请先检查本地修改。',
        )}
      </p>
      <CodeBlock
        language={locale}
        label="Terminal"
        code="npx shadcn@4.24.1 add @morphic/provider @morphic/input @morphic/button"
      />
      <p>
        {t(
          'The local modules include compiled styles. Adjust these imports if you changed aliases.ui. Each component’s Install tab has a direct command and local example.',
          '本地模块已引入编译好的样式。若修改过 aliases.ui，请相应调整导入路径。各组件的「安装」页签也提供直接安装命令和本地示例。',
        )}
      </p>
      <CodeBlock language={locale} label="Example.tsx" code={registryExample} />
      <div className="docs-links">
        <Link variant="plain" href="#/components/MorphicProvider/shadcn">
          {t('Try host colors', '体验宿主配色')}
        </Link>
        <Link variant="plain" href="#/showcase/studio">
          {t('Component studio', '组件工作台')}
        </Link>
        <Link variant="plain" href="./docs/registry.md">
          {t('Registry guide', '安装指南')}
        </Link>
      </div>
    </>
  );
}

export function Guide({ method }: { method: InstallationMethod }) {
  const locale = useLocale();
  const t = useText();
  return (
    <div className="guide">
      <header>
        <h1>{t('Get started', '快速开始')}</h1>
        <p>
          {t(
            'Morphic keeps the source of a change in sight. Open a search filter and the panel grows from the field. Close it and your draft is still there.',
            'Morphic 用形变交代操作之间的关系。展开搜索筛选，面板从输入框边缘长出。收起面板，刚才的输入仍留在原处。',
          )}
        </p>
      </header>
      <section>
        <div className="source-bar">
          <h2>{t('Use Morphic', '接入 Morphic')}</h2>
          <RadioGroup
            segmented
            label={t('Installation method', '接入方式')}
            value={method}
            onValueChange={(value) => {
              window.location.hash = value === 'npm' ? '#/docs' : '#/docs/' + value;
            }}
            items={[
              { value: 'npm', label: 'npm' },
              { value: 'git', label: 'GitHub' },
              { value: 'cdn', label: 'jsDelivr' },
              { value: 'registry', label: 'shadcn' },
            ]}
          />
        </div>
        {method === 'registry' ? (
          <RegistryGuide />
        ) : method === 'npm' || method === 'git' ? (
          <>
            <p>
              {method === 'npm'
                ? t(
                    'Use React and React DOM 18.2+ or 19 in an ESM project. The package ships compiled CSS and TypeScript declarations. No Tailwind setup is required.',
                    '适用于 React 和 React DOM 18.2+ 或 19 的 ESM 项目。包内包含编译好的 CSS 和 TypeScript 声明，无需配置 Tailwind。',
                  )
                : t(
                    'Start in an ESM project with React and React DOM 18.2+ or 19. Use Git, npm and Node 22.12+ to build the tagged source.',
                    '适用于 React 和 React DOM 18.2+ 或 19 的 ESM 项目。请准备 Git、npm 和 Node 22.12+，安装时会从标签构建源码。',
                  )}
            </p>
            <CodeBlock language={locale} label="Terminal" code={method === 'npm' ? install : installGit} />
            <p>
              {t(
                'Import the stylesheet once at the application entry point. A motion provider is optional.',
                '在应用入口引入一次样式表即可。需要统一调整弹簧或轮廓时，可添加 MotionProvider。',
              )}
            </p>
            <CodeBlock language={locale} label="main.tsx" code={"import '@fantasy194/morphic/styles.css';"} />
          </>
        ) : (
          <>
            <p>
              {t(
                'Save this HTML file and open it in a modern browser. jsDelivr loads the module and styles from the same GitHub tag. The import map shares one copy of React with your page.',
                '保存为 HTML 文件，用现代浏览器打开即可。jsDelivr 从同一个 GitHub 标签加载组件和样式，导入映射让组件与页面共用同一份 React。',
              )}
            </p>
            <div className="docs-links">
              <Link
                variant="plain"
                href="./cdn.html"
                endIcon={<Icon name="arrow-up-right" size={15} />}
                target="_blank"
                rel="noreferrer"
              >
                {t('Open example', '打开示例')}
              </Link>
              <Link variant="plain" href="./cdn.html" download="morphic.html">
                {t('Download HTML', '下载 HTML')}
              </Link>
            </div>
            <CodeBlock language={locale} label="cdn.html" code={browserExample.trimEnd()} />
          </>
        )}
      </section>
      <section>
        <h2>{t('Connect a slider to a number', '让数字跟随滑块')}</h2>
        <p>
          {t(
            'Move the thumb to preview a value. Keep business actions in onValueCommitted so cancelling a drag never confirms them.',
            '拖动时实时预览数值，在 onValueCommitted 中处理最终提交，避免取消拖动时误触发业务操作。',
          )}
        </p>
        <CodeBlock language={locale} code={demo} />
        <Link
          variant="plain"
          className="jump"
          href={route('LiquidSlider')}
          endIcon={<Icon name="arrow-right" size={16} />}
        >
          {t('Try Slider with a magnetic stop', '体验滑块的终点吸附')}
        </Link>
      </section>
      <section>
        <h2>{t('Make it yours', '自定义主题')}</h2>
        <p>
          {t(
            'Choose one of eight palettes in the header, including Aqua and Cyan. Copy the attributes to your html element. Set data-mp-theme for brightness and data-mp-palette for color.',
            '顶栏提供八套配色，包括水青（Aqua）和青蓝（Cyan）。将选中的主题属性复制到 html 元素，用 data-mp-theme 切换明暗，用 data-mp-palette 选择色系。',
          )}
        </p>
        <CodeBlock language={locale} label="HTML" code={preset} />
        <p>
          {t(
            'To create a palette, set data-mp-palette to "custom" and load these overrides after the library styles. Each pair gives the light color first, then the dark color.',
            '自定义配色时，把 data-mp-palette 设为 "custom"，在组件库样式之后引入下面的 CSS。每组颜色依次对应浅色和深色。',
          )}
        </p>
        <CodeBlock language={locale} label="CSS" code={theme} />
      </section>
      <section>
        <h2>{t('Type and icons', '字体与图标')}</h2>
        <p>
          {t(
            'The site pairs Manrope for English and numbers with Noto Sans SC for Chinese. The library uses local fonts. To match the site, serve these two variable families in your app.',
            '本站用 Manrope 排英文与数字，简体中文使用 Noto Sans SC。组件库默认使用本机字体，需要与本站一致时可在应用中加载这两套可变字体。',
          )}
        </p>
        <p>
          {t(
            'Set --mp-font for body text. Headings, controls, figures and code can each use a separate family through --mp-heading-font, --mp-control-font, --mp-number-font and --mp-code-font.',
            '正文使用 --mp-font。标题、控件、数字和代码可分别通过 --mp-heading-font、--mp-control-font、--mp-number-font 和 --mp-code-font 设置字体。',
          )}
        </p>
        <p>
          {t(
            'Icon uses Lucide symbols. Label an icon button on the button itself. Give an independent status icon a label when it conveys the only description.',
            'Icon 使用 Lucide 图标。图标按钮的名称写在按钮上。图标单独传达状态时，给图标设置 label。',
          )}
        </p>
        <Link
          variant="plain"
          className="jump"
          href={route('Icon')}
          endIcon={<Icon name="arrow-right" size={16} />}
        >
          {t('Browse icons', '浏览图标')}
        </Link>
      </section>
      <section>
        <h2>{t('Tune the corners and joins', '调整轮廓与连接')}</h2>
        <p>
          {t(
            'Wrap the app or a single form in MotionProvider. Set superellipse to 2 for round corners or 5 for squarer ones. The default is 3. Fusion blur softens the joins and leaves labels sharp.',
            '用 MotionProvider 包住整个应用或一组表单。超椭圆指数默认为 3，调到 2 时转角更圆，调到 5 时更方。融合模糊只柔化连接处，文字保持清晰。',
          )}
        </p>
        <CodeBlock
          language={locale}
          code={`import { Input, MotionProvider } from '@fantasy194/morphic';

export function Form() {
  return (
    <MotionProvider superellipse={3.5} fusionBlur={4}>
      <Input label="Name" name="name" />
    </MotionProvider>
  );
}`}
        />
        <Link
          variant="plain"
          className="jump"
          href="#/playground"
          endIcon={<Icon name="arrow-right" size={16} />}
        >
          {t('Try the superellipse slider', '试试超椭圆滑块')}
        </Link>
      </section>
      <section>
        <h2>{t('Motion and accessibility', '动效与无障碍')}</h2>
        <p>
          {t(
            'A spring describes a visual change. Its destination comes from application state. A system request for reduced motion always takes precedence and is observed live.',
            '弹簧负责呈现变化，目标值由已确认的应用状态决定。组件会实时响应系统减少动效设置。',
          )}
        </p>
        <p>
          {t(
            'Press Tab to follow the short mark from one control to the next. A tinted field is ready for typing. A check or a filled selection stays in place until the value changes. High contrast mode keeps a system outline.',
            '按 Tab，可以看到短标记跟随焦点移动。输入区底色微变，表示可以编辑。选中的底色和勾号会一直保留到值发生改变。高对比度模式下使用系统轮廓。',
          )}
        </p>
        <div className="docs-links">
          <Link variant="plain" href="#/components/inputs">
            {t('Input patterns', '输入交互')}
          </Link>
          <Link variant="plain" href="#/components/data">
            {t('Project task table', '项目任务表')}
          </Link>
          <Link variant="plain" href="./docs/motion.md" endIcon={<Icon name="arrow-up-right" size={15} />}>
            {t('Motion API and geometry', '动效 API 与几何计算')}
          </Link>
          <Link
            variant="plain"
            href="./docs/design-language.md"
            endIcon={<Icon name="arrow-up-right" size={15} />}
          >
            {t('Design principles', '设计原则')}
          </Link>
          <Link variant="plain" href="#/showcase" endIcon={<Icon name="arrow-right" size={15} />}>
            {t('Playlist example', '歌单组合示例')}
          </Link>
        </div>
      </section>
      <section>
        <h2>{t('For coding assistants', '供编程助手使用')}</h2>
        <p>
          {t(
            'Use the index for a focused lookup, or load the full file with examples and generated TypeScript declarations.',
            '用索引按需查阅组件，或一次读取全部示例与生成的 TypeScript 类型声明。',
          )}
        </p>
        <div className="docs-links">
          <Link variant="plain" href="./llms.txt">
            llms.txt
            <Icon name="arrow-up-right" size={15} />
          </Link>
          <Link variant="plain" href="./llms-full.txt">
            llms-full.txt
            <Icon name="arrow-up-right" size={15} />
          </Link>
        </div>
      </section>
    </div>
  );
}
