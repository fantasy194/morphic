import { useRef, useState, type ComponentType } from 'react';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { MotionProvider, SegmentedControl, Select, Switch, useMotion } from '@fantasy194/morphic';
import { catalog, Code, Demo, install, route, title, useText } from './commons';
import api from './generated/api.json';
import quickstart from '../docs/getting-started.md?raw';

type Entry = (typeof catalog)[number];
const slowable = new Set([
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
  'SharedElement',
  'Switch',
  'Stagger',
  'RollingNumber',
]);
const groups = ['Motion', 'Inputs', 'Navigation', 'Overlays'];
const zhNames = ['动效', '表单与操作', '导航', '浮层'];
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

export default function Reference({ current }: { current?: Entry }) {
  return current ? <Components current={current} /> : <Guide />;
}

export function Components({ current }: { current: Entry }) {
  const t = useText();
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('example');
  const [replay, setReplay] = useState(0);
  const [slow, setSlow] = useState(false);
  const { stiffness, reducedMotion } = useMotion();
  const showSlow = slowable.has(current.name) && !reducedMotion;
  const searchBox = useRef<HTMLInputElement>(null);
  const results = catalog.filter((item) =>
    (item.name + ' ' + title(item.name) + ' ' + item.group + ' ' + item.zh)
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const entries = groups.flatMap((group) => catalog.filter((item) => item.group === group));
  const index = entries.indexOf(current);
  const previous = entries[(index - 1 + entries.length) % entries.length];
  const next = entries[(index + 1) % entries.length];
  const file = `./examples/${current.name}.tsx`;
  const content = mode === 'example' ? sources[file].trimEnd() : api[current.name as keyof typeof api];
  const searchLabel = t('Search components', '搜索组件');
  const jump = (name: string) => {
    window.location.hash = route(name);
    setSearch('');
    setMode('example');
  };
  return (
    <div className="reference">
      <aside className="sidebar" aria-label={t('Component index', '组件目录')}>
        <label className="search">
          <Search size={16} />
          <input
            type="search"
            value={search}
            aria-label={searchLabel}
            placeholder={searchLabel}
            ref={searchBox}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && results[0]) {
                jump(results[0].name);
                searchBox.current?.blur();
              }
            }}
          />
        </label>
        <div className="links">
          {groups.map((group, i) => {
            const items = results.filter((item) => item.group === group);
            return items.length ? (
              <div className="nav-section" key={group}>
                <strong>{t(group, zhNames[i])}</strong>
                {items.map((item) => (
                  <a
                    key={item.name}
                    href={route(item.name)}
                    onClick={() => {
                      setSearch('');
                      setMode('example');
                    }}
                    aria-current={item.name === current.name ? 'page' : undefined}
                  >
                    {title(item.name)}
                  </a>
                ))}
              </div>
            ) : null;
          })}
          {!results.length && <p role="status">{t('No matching components.', '没有匹配的组件。')}</p>}
        </div>
      </aside>
      <article className="detail">
        <Select
          className="mobile-jump"
          value={current.name}
          label={t('Choose a component', '选择组件')}
          onValueChange={jump}
          items={entries.map(({ name }) => ({ value: name, label: title(name) }))}
        />
        <header>
          <h1>{title(current.name)}</h1>
          <p>{t(current.description, current.zh)}</p>
        </header>
        <div className="preview-bar">
          <h2>{t('Preview', '实时预览')}</h2>
          {showSlow && <Switch checked={slow} onCheckedChange={setSlow} label={t('Slow motion', '慢放')} />}
          <button
            className="reset"
            aria-label={t('Reset example', '重置示例')}
            onClick={() => setReplay((n) => n + 1)}
          >
            <RotateCcw size={14} />
            <span>{t('Reset example', '重置示例')}</span>
          </button>
        </div>
        <div className="preview">
          <MotionProvider stiffness={showSlow && slow ? stiffness / 9 : stiffness}>
            <Demo key={current.name + replay} name={current.name} component={examples[file]} />
          </MotionProvider>
        </div>
        {transfers.some(({ name }) => name === current.name) && (
          <nav className="transfer-links" aria-label={t('Shared motion', '同系列转场')}>
            {transfers.map(({ name, purpose, zh }) => (
              <a key={name} href={route(name)} aria-current={name === current.name ? 'page' : undefined}>
                <span>{t(purpose, zh)}</span>
                {title(name)}
              </a>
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
          <a href={`./docs/components/${current.name}.md`} target="_blank" rel="noreferrer">
            Markdown <ArrowUpRight size={15} />
          </a>
        </div>
        <Code code={content} label={mode === 'example' ? 'TSX' : 'TypeScript'} />
        <div className="next-prev">
          <a href={route(previous.name)}>
            <ChevronLeft size={15} />
            {title(previous.name)}
          </a>
          <a href={route(next.name)}>
            {title(next.name)}
            <ChevronRight size={15} />
          </a>
        </div>
      </article>
    </div>
  );
}

const demo = quickstart.split('```tsx')[1].split('```')[0].trim();
const theme = quickstart.split('```css')[1].split('```')[0].trim();

export function Guide() {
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
        <Code label="Terminal" code={install} />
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
        <Code code={demo} />
        <a className="jump" href={route('LiquidSlider')}>
          {t('Try Liquid Slider', '体验流体滑块')}
          <ArrowRight size={16} />
        </a>
      </section>
      <section>
        <h2>{t('Make it yours', '自定义主题')}</h2>
        <p>
          {t(
            'Set data-mp-theme on the html element so dialogs and popovers inherit the same theme. Override the CSS variables you need.',
            '将 data-mp-theme 设置在 html 元素上，让对话框和浮层继承相同主题。可以单独覆盖需要的 CSS 变量。',
          )}
        </p>
        <Code label="CSS" code={theme} />
      </section>
      <section>
        <h2>{t('Tune the corners and joins', '调整轮廓与连接')}</h2>
        <p>
          {t(
            'Wrap the app or a single form in MotionProvider. Set superellipse to 2 for round corners or 5 for squarer ones. The default is 3. Fusion blur softens the joins and leaves labels sharp.',
            '用 MotionProvider 包住整个应用或一组表单。超椭圆指数默认为 3，调到 2 时转角更圆，调到 5 时更方。融合模糊只柔化连接处，文字保持清晰。',
          )}
        </p>
        <Code
          code={`import { Input, MotionProvider } from '@fantasy194/morphic';

export function Form() {
  return (
    <MotionProvider superellipse={3.5} fusionBlur={4}>
      <Input label="Name" name="name" />
    </MotionProvider>
  );
}`}
        />
        <a className="jump" href="#/playground">
          {t('Try the superellipse slider', '试试超椭圆滑块')}
          <ArrowRight size={16} />
        </a>
      </section>
      <section>
        <h2>{t('Motion and accessibility', '动效与无障碍')}</h2>
        <p>
          {t(
            'A spring describes a visual change. Its destination comes from application state. A system request for reduced motion always takes precedence and is observed live.',
            '弹簧负责呈现变化，目标值由已确认的应用状态决定。组件会实时响应系统减少动效设置。',
          )}
        </p>
        <div className="docs-links">
          <a href="./docs/motion.md">
            {t('Motion API and geometry', '动效 API 与几何计算')}
            <ArrowUpRight size={15} />
          </a>
          <a href="./docs/design-language.md">
            {t('Design principles', '设计原则')}
            <ArrowUpRight size={15} />
          </a>
          <a href="#/showcase">
            {t('Playlist example', '歌单组合示例')}
            <ArrowRight size={15} />
          </a>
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
          <a href="./llms.txt">
            llms.txt
            <ArrowUpRight size={15} />
          </a>
          <a href="./llms-full.txt">
            llms-full.txt
            <ArrowUpRight size={15} />
          </a>
        </div>
      </section>
    </div>
  );
}
