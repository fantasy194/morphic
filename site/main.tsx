import { StrictMode, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, Languages, Moon, Sun } from 'lucide-react';
import { MotionProvider, SharedElement, SharedLayout } from '@fantasy194/morphic';
import { materialDefaults } from '@fantasy194/morphic/core';
import '@fantasy194/morphic/styles.css';
import { catalog, language, repo, route, useText, version } from './commons';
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
    page: page === 'components' || page === 'docs' || page === 'showcase' ? page : 'playground',
    slug,
  };
}

function App({ zh, toggleLocale }: { zh: boolean; toggleLocale: () => void }) {
  const t = useText();
  const { page, slug } = usePage();
  const [dark, setDark] = useState(document.documentElement.dataset.mpTheme === 'dark');
  const explicitTheme = useRef(Boolean(preference('theme')));
  const [reduce, setReduce] = useState(() => preference('reduce') === 'true');
  const [material, setMaterial] = useState<Material>(() => {
    const n = Number(preference('superellipse'));
    return { ...materialDefaults, superellipse: n >= 2 && n <= 5 ? n : materialDefaults.superellipse };
  });
  const component = catalog.find((item) => item.name === slug) ?? catalog[0];
  const nav = [
    ['playground', t('Playground', '动效实验室'), '#/playground'],
    ['components', t('Components', '组件'), route(component.name)],
    ['showcase', t('Showcase', '组合示例'), '#/showcase'],
    ['docs', t('Docs', '文档'), '#/docs'],
  ];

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
      page === 'components'
        ? component.name
        : page === 'docs'
          ? 'Docs'
          : page === 'showcase'
            ? 'Showcase'
            : 'Liquid Motion';
    document.title = heading + ' · Morphic';
    const markdown = document.querySelector<HTMLLinkElement>('link[rel="alternate"]');
    if (markdown)
      markdown.href =
        page === 'components'
          ? `./docs/components/${component.name}.md`
          : page === 'showcase'
            ? './docs/composition.md'
            : page === 'docs'
              ? './docs/getting-started.md'
              : './index.md';
    window.scrollTo(0, 0);
  }, [page, component.name]);
  const themeLabel = dark ? t('Light mode', '浅色模式') : t('Dark mode', '深色模式');
  return (
    <MotionProvider {...material} reducedMotion={reduce}>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('content')?.focus();
        }}
      >
        {t('Skip to content', '跳到正文')}
      </a>
      <header className="mast">
        <div className="shell mast-inner">
          <a href="#/playground" className="wordmark">
            <img src="./morphic.svg" alt="" width={36} height={36} />
            Morphic
            <span className="version">v{version}</span>
          </a>
          <nav aria-label={t('Main', '主导航')}>
            <SharedLayout>
              {nav.map(([key, text, url]) => (
                <a key={key} href={url} aria-current={page === key ? 'page' : undefined}>
                  {text}
                  {page === key && <SharedElement layoutId="route" className="nav-line" aria-hidden />}
                </a>
              ))}
            </SharedLayout>
          </nav>
          <div className="tools">
            <button
              type="button"
              className="icon-button"
              title={zh ? 'English' : '简体中文'}
              aria-label={zh ? 'English' : '简体中文'}
              onClick={toggleLocale}
            >
              <Languages size={19} />
            </button>
            <button
              type="button"
              className="icon-button"
              title={themeLabel}
              aria-label={themeLabel}
              onClick={() => {
                explicitTheme.current = true;
                setDark(!dark);
                save('theme', dark ? 'light' : 'dark');
              }}
            >
              {dark ? <Sun size={19} /> : <Moon size={18} />}
            </button>
            <span className="divider" />
            <a className="github" href={repo} target="_blank" rel="noreferrer">
              GitHub
              <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
      </header>
      <main id="content" className="shell" tabIndex={-1}>
        {page === 'playground' && (
          <Playground
            material={material}
            onChange={setMaterial}
            reduce={reduce}
            setReduce={(v) => {
              setReduce(v);
              save('reduce', String(v));
            }}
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
            <Reference current={page === 'components' ? component : undefined} />
          )}
          {page === 'showcase' && <Showcase />}
        </Suspense>
      </main>
      <footer className="shell foot">
        <span>
          <img src="./morphic.svg" alt="" width="23" height="23" />
          Morphic · <a href="./LICENSE.txt">MIT</a>
        </span>
        <a href="./original.html">{t('Original demo', '原版演示')}</a>
        <a href="./llms.txt">llms.txt</a>
        <a href="./llms-full.txt">llms-full.txt</a>
        <a href="./notices.md">{t('Credits', '第三方声明')}</a>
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
