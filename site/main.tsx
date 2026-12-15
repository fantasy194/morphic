import { StrictMode, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, Languages, Moon, Sun } from 'lucide-react';
import { MotionProvider, Link, Navigation, IconButton } from '@fantasy194/morphic';
import { materialDefaults } from '@fantasy194/morphic/core';
import '@fantasy194/morphic/styles.css';
import { catalog, language, repo, useText, version } from './commons';
import { Playground, type Material } from './playground';
import './site.css';

const Reference = lazy(() => import('./reference'));
const Showcase = lazy(() => import('./showcase'));

function preference(key: string) {
  try {
    return localStorage.getItem('morphic-' + key);
  } catch {
    return null;
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem('morphic-' + key, value);
  } catch {
    /* Storage can be disabled. */
  }
}

function usePage() {
  const current = () => window.location.hash.slice(2).split('/');
  const [[page, slug], setPage] = useState(current);
  useEffect(() => {
    const update = () => setPage(current());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return {
    page:
      page === 'inputs' || page === 'data'
        ? 'components'
        : page === 'components' || page === 'docs' || page === 'showcase'
          ? page
          : 'playground',
    slug: page === 'inputs' || page === 'data' ? page : slug,
  };
}

function App({ zh, toggleLocale }: { zh: boolean; toggleLocale: () => void }) {
  const t = useText();
  const { page, slug } = usePage();
  const [dark, setDark] = useState(document.documentElement.dataset.mpTheme === 'dark');
  const explicitTheme = useRef(Boolean(preference('theme')));
  const [reduce, setReduce] = useState(() => preference('reduce') === 'true');
  function updateReduce(value: boolean) {
    setReduce(value);
    save('reduce', String(value));
  }
  useEffect(() => {
    document.documentElement.toggleAttribute('data-mp-feedback-reduced', reduce);
  }, [reduce]);
  const [feedback, setFeedback] = useState(() => {
    const value = Number(preference('feedback') ?? 1);
    return Number.isFinite(value) && value >= 0 && value <= 1.5 ? value : 1;
  });
  useEffect(() => {
    save('feedback', String(feedback));
    document.documentElement.style.setProperty('--mp-feedback', String(feedback));
  }, [feedback]);
  const [material, setMaterial] = useState<Material>(() => {
    const n = Number(preference('superellipse'));
    return { ...materialDefaults, superellipse: n >= 2 && n <= 5 ? n : materialDefaults.superellipse };
  });
  const component = catalog.find((item) => item.name === slug);
  const collection = page === 'components' && (slug === 'inputs' || slug === 'data') ? slug : undefined;
  const nav = [
    ['playground', t('Playground', '动效实验室'), '#/playground'],
    ['components', t('Components', '组件'), '#/components'],
    ['showcase', t('Showcase', '组合示例'), '#/showcase'],
    ['docs', t('Docs', '文档'), '#/docs'],
  ].map(([value, label, href]) => ({ value, label, href }));

  useEffect(() => {
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    const follow = () => {
      if (!explicitTheme.current) setDark(scheme.matches);
    };
    follow();
    scheme.addEventListener('change', follow);
    return () => scheme.removeEventListener('change', follow);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.mpTheme = dark ? 'dark' : 'light';
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
  }, [dark, zh]);
  useEffect(() => {
    const n = material.superellipse;
    save('superellipse', String(n));
    document.documentElement.style.setProperty('--mp-corner-k', String(Math.log2(n)));
    document.documentElement.style.setProperty('--mp-corner-scale', String(2 / n));
  }, [material.superellipse]);
  useEffect(() => {
    const heading =
      collection === 'inputs'
        ? 'Morphic Input'
        : collection === 'data'
          ? 'Morphic Data'
          : page === 'components'
            ? (component?.name ?? 'Components')
            : page === 'docs'
              ? 'Docs'
              : page === 'showcase'
                ? 'Showcase'
                : 'Liquid Motion';
    document.title = heading + ' · Morphic';
    const markdown = document.querySelector<HTMLLinkElement>('link[rel="alternate"]');
    if (markdown)
      markdown.href = collection
        ? `./docs/${collection}.md`
        : page === 'components'
          ? component
            ? `./docs/components/${component.name}.md`
            : './llms.txt'
          : page === 'showcase'
            ? './docs/composition.md'
            : page === 'docs'
              ? './docs/getting-started.md'
              : './index.md';
    window.scrollTo(0, 0);
  }, [page, component, collection]);
  const themeLabel = dark ? t('Light mode', '浅色模式') : t('Dark mode', '深色模式');
  return (
    <MotionProvider {...material} reducedMotion={reduce}>
      <Link
        variant="plain"
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('content')?.focus();
        }}
      >
        {t('Skip to content', '跳到正文')}
      </Link>
      <header className="mast">
        <div className="shell mast-inner">
          <Link variant="plain" href="#/playground" className="wordmark">
            <img src="./morphic.svg" alt="" width={36} height={36} />
            Morphic
            <span className="version">v{version}</span>
          </Link>
          <Navigation label={t('Main', '主导航')} value={page} items={nav} />
          <div className="tools">
            <IconButton
              size="compact"
              title={zh ? 'English' : '简体中文'}
              label={zh ? 'English' : '简体中文'}
              onClick={toggleLocale}
            >
              <Languages size={19} />
            </IconButton>
            <IconButton
              size="compact"
              title={themeLabel}
              label={themeLabel}
              onClick={() => {
                explicitTheme.current = true;
                setDark(!dark);
                save('theme', dark ? 'light' : 'dark');
              }}
            >
              {dark ? <Sun size={19} /> : <Moon size={18} />}
            </IconButton>
            <span className="divider" />
            <Link variant="plain" className="github" href={repo} target="_blank" rel="noreferrer">
              GitHub
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </header>
      <main id="content" className={collection ? 'shell shell-collection' : 'shell'} tabIndex={-1}>
        {page === 'playground' && (
          <Playground
            feedback={feedback}
            setFeedback={setFeedback}
            material={material}
            onChange={setMaterial}
            reduce={reduce}
            setReduce={updateReduce}
          />
        )}
        <Suspense
          fallback={
            <div className="route-progress" role="status">
              {t('Loading…', '加载中…')}
            </div>
          }
        >
          {(page === 'components' || page === 'docs') && (
            <Reference
              guide={page === 'docs'}
              current={component}
              collection={collection}
              reduce={reduce}
              setReduce={updateReduce}
            />
          )}
          {page === 'showcase' && <Showcase />}
        </Suspense>
      </main>
      <footer className="shell foot">
        <span>
          <img src="./morphic.svg" alt="" width="23" height="23" />
          Morphic ·{' '}
          <Link variant="plain" href="./LICENSE.txt">
            MIT
          </Link>
        </span>
        <Link variant="plain" href="./original.html">
          {t('Original demo', '原版演示')}
        </Link>
        <Link variant="plain" href="./llms.txt">
          llms.txt
        </Link>
        <Link variant="plain" href="./llms-full.txt">
          llms-full.txt
        </Link>
        <Link variant="plain" href="./notices.md">
          {t('Credits', '第三方声明')}
        </Link>
      </footer>
    </MotionProvider>
  );
}

function Root() {
  const [zh, setZh] = useState(() => (preference('lang') ?? navigator.language).startsWith('zh'));
  return (
    <language.Provider value={zh}>
      <App
        zh={zh}
        toggleLocale={() => {
          save('lang', zh ? 'en' : 'zh');
          setZh(!zh);
        }}
      />
    </language.Provider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
