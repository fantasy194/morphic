import { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Table2,
  TextCursorInput,
} from 'lucide-react';
import Families from './families';
import {
  Button,
  CodeBlock,
  Link,
  Navigation,
  LiquidInput,
  Surface,
  MotionProvider,
  SegmentedControl,
  Select,
  Switch,
  useMotion,
} from '@fantasy194/morphic';
import { catalog, useLocale, Demo, install, route, title, useText } from './commons';
import api from './generated/api.json';
import quickstart from '../docs/getting-started.md?raw';

type Entry = (typeof catalog)[number];
const slowable = new Set([
  'Navigation',
  'Slider',
  'LiquidInput',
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
  'SourceToast',
  'FusionPair',
  'FusionField',
  'SharedElement',
  'Switch',
  'Stagger',
  'RollingNumber',
]);
const groups = [
  'Foundations',
  'Motion',
  'Inputs',
  'Input surfaces',
  'Morphic Data',
  'Navigation',
  'Overlays',
];
const zhNames = ['基础组件', '动效', '表单与操作', '流体输入', 'Morphic 数据', '导航', '浮层'];
const transfers = [
  { name: 'SegmentedControl', purpose: 'Choose a value', zh: '切换选项' },
  { name: 'GooeyTabs', purpose: 'Switch panels', zh: '切换面板' },
  { name: 'SharedElement', purpose: 'Move across layouts', zh: '跨容器移动' },
];
const examples = import.meta.glob<ComponentType>('./examples/*.tsx', { eager: true, import: 'default' });
const sources = import.meta.glob<string>('./examples/*.tsx', {
  eager: true,
  import: 'default',
  query: '?raw',
});

type Collection = 'inputs' | 'data';
type ReferenceProps = {
  guide: boolean;
  current?: Entry;
  collection?: Collection;
  reduce: boolean;
  setReduce: (value: boolean) => void;
};

const entries = groups.flatMap((group) => catalog.filter((item) => item.group === group));
function useCollections() {
  const t = useText();
  return [
    {
      value: 'inputs',
      label: 'Morphic Input',
      href: route('inputs'),
      Icon: TextCursorInput,
      description: t(
        'Compare six ways to enter, validate and move text.',
        '对比六种输入、校验与文本转移方式。',
      ),
    },
    {
      value: 'data',
      label: 'Morphic Data',
      href: route('data'),
      Icon: Table2,
      description: t('Filter, group and edit a table of project tasks.', '在项目任务表中筛选、分组和编辑。'),
    },
  ];
}

export default function Reference({ guide, current, collection, reduce, setReduce }: ReferenceProps) {
  if (guide) return <Guide />;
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
  const results = entries.filter(({ name, group, zh }) =>
    match(name, title(name), group, zh, zhNames[groups.indexOf(group)]),
  );
  const clear = () => setSearch('');
  function jump(name: string) {
    window.location.hash = name === 'all' ? '#/components' : route(name);
    clear();
  }
  const label = t('Search components', '搜索组件');
  const searchField = (
    <LiquidInput
      type="search"
      label={label}
      hideLabel
      clearLabel={t('Clear search', '清空搜索')}
      placeholder={label}
      value={search}
      onValueChange={setSearch}
      onKeyDown={(e) => {
        const first = results[0]?.name ?? families[0]?.value;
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
  results: Entry[];
  value?: string;
  onNavigate?: () => void;
}) {
  const t = useText();
  return (
    <>
      {groups.map((group, i) => {
        const items = results.filter((item) => item.group === group);
        if (!items.length) return null;
        const label = t(group, zhNames[i]);
        return (
          <div key={group} className="nav-section">
            {value ? <strong>{label}</strong> : <h2>{label}</h2>}
            <Navigation
              orientation="vertical"
              label={label}
              value={value}
              onNavigate={onNavigate}
              items={items.map(({ name }) => ({ value: name, label: title(name), href: route(name) }))}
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
        {searchField}
      </header>
      {families.length > 0 && (
        <section className="collections" aria-label={t('Collections', '组件系列')}>
          {families.map(({ value, label, href, Icon, description }) => (
            <Link key={value} variant="plain" href={href}>
              <Surface>
                <Icon size={24} aria-hidden />
                <div>
                  <h2>{label}</h2>
                  <p>{description}</p>
                </div>
                <ArrowRight size={20} aria-hidden />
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
  const locale = useLocale();
  const { searchField, results, families, collections, clear, jump, empty, query } = useIndex();
  const [mode, setMode] = useState('example');
  const [replay, setReplay] = useState(0);
  const [slow, setSlow] = useState(false);
  const { stiffness, reducedMotion } = useMotion();
  const showSlow = slowable.has(current.name) && !reducedMotion;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (query) return;
    const node = list.current;
    const active = node?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!node || !active) return;
    function reveal() {
      if (!node || !active || !node.clientHeight) return;
      const box = node.getBoundingClientRect();
      const link = active.getBoundingClientRect();
      if (link.top < box.top || link.bottom > box.bottom)
        node.scrollTop += link.top - box.top - (box.height - link.height) / 2;
    }
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(node);
    return () => observer.disconnect();
  }, [current.name, query]);
  const all = { value: 'all', label: t('All components', '全部组件'), href: '#/components' };
  const onNavigate = () => {
    clear();
    setMode('example');
  };
  const index = entries.indexOf(current);
  const previous = entries[(index - 1 + entries.length) % entries.length];
  const next = entries[(index + 1) % entries.length];
  const file = `./examples/${current.name}.tsx`;
  const content = mode === 'example' ? sources[file].trimEnd() : api[current.name as keyof typeof api];

  return (
    <div className="reference">
      <aside className="sidebar" aria-label={t('Component index', '组件目录')}>
        {searchField}
        <div className="links" ref={list}>
          {(!query || families.length > 0) && (
            <Navigation
              className="nav-section"
              orientation="vertical"
              label={t('Collections', '组件系列')}
              items={query ? families : [all, ...families]}
              onNavigate={onNavigate}
            />
          )}
          <IndexGroups results={results} value={current.name} onNavigate={onNavigate} />
          {empty}
        </div>
      </aside>
      <article className="detail">
        <Select
          className="mobile-jump"
          value={current.name}
          label={t('Choose a component', '选择组件')}
          onValueChange={(value) => {
            jump(value);
            setMode('example');
          }}
          items={[all, ...collections, ...entries.map(({ name }) => ({ value: name, label: title(name) }))]}
        />
        <header>
          <h1>{title(current.name)}</h1>
          <p>{t(current.description, current.zh)}</p>
        </header>
        <div className="preview-bar">
          <h2>{t('Preview', '实时预览')}</h2>
          {showSlow && <Switch checked={slow} onCheckedChange={setSlow} label={t('Slow motion', '慢放')} />}
          <Button
            variant="ghost"
            size="compact"
            className="reset"
            aria-label={t('Reset example', '重置示例')}
            onClick={() => setReplay((n) => n + 1)}
          >
            <RotateCcw size={14} />
            <span>{t('Reset example', '重置示例')}</span>
          </Button>
        </div>
        <Surface radius={16} className="preview">
          <MotionProvider stiffness={showSlow && slow ? stiffness / 9 : stiffness}>
            <Demo key={current.name + replay} name={current.name} component={examples[file]} />
          </MotionProvider>
        </Surface>
        {current.group === 'Morphic Data' && (
          <Link variant="plain" className="family-link" href="#/components/data">
            {t('Open the project task table', '打开项目任务表')} <ArrowRight size={16} />
          </Link>
        )}
        {current.group === 'Input surfaces' && (
          <Link variant="plain" className="family-link" href="#/components/inputs">
            {t('Compare all six input patterns', '对比六种输入交互')} <ArrowRight size={16} />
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
                {title(name)}
              </Link>
            ))}
          </nav>
        )}
        <div className="source-bar">
          <SegmentedControl
            label={t('Reference', '参考资料')}
            value={mode}
            onValueChange={setMode}
            items={[
              { value: 'example', label: t('Example', '示例代码') },
              { value: 'api', label: 'API' },
            ]}
          />
          <Link
            variant="plain"
            href={`./docs/components/${current.name}.md`}
            target="_blank"
            rel="noreferrer"
          >
            Markdown <ArrowUpRight size={15} />
          </Link>
        </div>
        <CodeBlock language={locale} code={content} label={mode === 'example' ? 'TSX' : 'TypeScript'} />
        <div className="next-prev">
          <Link variant="plain" href={route(previous.name)}>
            <ChevronLeft size={15} />
            {title(previous.name)}
          </Link>
          <Link variant="plain" href={route(next.name)}>
            {title(next.name)}
            <ChevronRight size={15} />
          </Link>
        </div>
      </article>
    </div>
  );
}

const demo = quickstart.split('```tsx')[1].split('```')[0].trim();
const preset = quickstart.split('```html')[1].split('```')[0].trim();
const theme = quickstart.split('```css')[1].split('```')[0].trim();

export function Guide() {
  const locale = useLocale();
  const t = useText();
  return (
    <div className="guide">
      <header>
        <h1>{t('Get started', '快速开始')}</h1>
        <p>
          {t(
            'Morphic uses shape to show which controls belong together. Try the shared highlights, staggered actions and rolling numbers in a React project.',
            'Morphic 通过形变展现控件之间的关系。在 React 项目中试试共享高亮、错峰展开和数字滚动。',
          )}
        </p>
      </header>
      <section>
        <h2>{t('Install from GitHub', '从 GitHub 安装')}</h2>
        <p>
          {t(
            'Start in an ESM project with React and React DOM 18.2+ or 19. Use Git, npm and Node 22.12+ to build the tagged source.',
            '适用于 React 和 React DOM 18.2+ 或 19 的 ESM 项目。请准备 Git、npm 和 Node 22.12+，安装时会从标签构建源码。',
          )}
        </p>
        <CodeBlock language={locale} label="Terminal" code={install} />
        <p>
          {t(
            'Import the stylesheet once at the application entry point. A motion provider is optional.',
            '在应用入口引入一次样式表即可。需要统一调整弹簧或轮廓时，可添加 MotionProvider。',
          )}
        </p>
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
        <Link variant="plain" className="jump" href={route('LiquidSlider')}>
          {t('Try Liquid Slider', '体验流体滑块')}
          <ArrowRight size={16} />
        </Link>
      </section>
      <section>
        <h2>{t('Make it yours', '自定义主题')}</h2>
        <p>
          {t(
            'Pick a color theme in the header and copy its attributes to your html element. Change data-mp-theme for light or dark mode and data-mp-palette for the color family.',
            '在顶栏选择配色主题，复制属性到 html 元素。用 data-mp-theme 切换明暗，用 data-mp-palette 选择色系。',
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
        <Link variant="plain" className="jump" href="#/playground">
          {t('Try the superellipse slider', '试试超椭圆滑块')}
          <ArrowRight size={16} />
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
          <Link variant="plain" href="./docs/motion.md">
            {t('Motion API and geometry', '动效 API 与几何计算')}
            <ArrowUpRight size={15} />
          </Link>
          <Link variant="plain" href="./docs/design-language.md">
            {t('Design principles', '设计原则')}
            <ArrowUpRight size={15} />
          </Link>
          <Link variant="plain" href="#/showcase">
            {t('Playlist example', '歌单组合示例')}
            <ArrowRight size={15} />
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
            <ArrowUpRight size={15} />
          </Link>
          <Link variant="plain" href="./llms-full.txt">
            llms-full.txt
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  );
}
