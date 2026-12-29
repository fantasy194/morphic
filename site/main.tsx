import { StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Icon,
  MotionProvider,
  Link,
  Navigation,
  Button,
  LoadingIndicator,
  Tooltip,
} from '@fantasy194/morphic';
import { materialDefaults } from '@fantasy194/morphic/core';
import '@fantasy194/morphic/styles.css';
import '@fontsource-variable/noto-sans-sc/wght.css';
import { language, repo, useText, version } from './commons';
import { resolveExample, componentFor } from './component-index';
import { Playground, type Material } from './playground';
import { preference, save } from './preferences';
import { Appearance } from './appearance';
import './site.css';
import './utilities.css';

const Reference = lazy(() => import('./reference'));
const Showcase = lazy(() => import('./showcase'));
const Studio = lazy(() => import('./studio'));

function usePage() {
  const current = () => window.location.hash.slice(2).split('/');
  const [[page, slug, exampleKey], setPage] = useState(current);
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
    exampleKey,
    slug: page === 'inputs' || page === 'data' ? page : slug,
  };
}

function BrandMark({ size }: { size: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <use href="./morphic.svg#mark" />
    </svg>
  );
}

function App({ zh, toggleLocale }: { zh: boolean; toggleLocale: () => void }) {
  const t = useText();
  const { page, slug, exampleKey } = usePage();
  const studio = page === 'showcase' && slug === 'studio';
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
  const component = page === 'components' ? resolveExample(slug, exampleKey) : undefined;
  const family = component && componentFor(component);
  const collection = page === 'components' && (slug === 'inputs' || slug === 'data') ? slug : undefined;
  const nav = [
    ['playground', t('Playground', '动效实验室'), '#/playground'],
    ['components', t('Components', '组件'), '#/components'],
    ['showcase', t('Showcase', '组合示例'), '#/showcase'],
    ['docs', t('Docs', '文档'), '#/docs'],
  ].map(([value, label, href]) => ({ value, label, href }));

  useEffect(() => {
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
  }, [zh]);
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
            ? (family?.label ?? 'Components')
            : page === 'docs'
              ? 'Docs'
              : page === 'showcase'
                ? studio
                  ? t('Component studio', '组件工作台')
                  : 'Showcase'
                : 'Liquid Motion';
    const example = component?.example;
    document.title = [heading, example && t(example.en, example.zh), 'Morphic'].filter(Boolean).join(' · ');
    const markdown = document.querySelector<HTMLLinkElement>('link[rel="alternate"]');
    if (markdown)
      markdown.href = collection
        ? `./docs/${collection}.md`
        : page === 'components'
          ? family
            ? `./docs/components/${family.id}.md`
            : './llms.txt'
          : page === 'showcase'
            ? studio
              ? './docs/registry.md'
              : './docs/composition.md'
            : page === 'docs'
              ? slug === 'registry'
                ? './docs/registry.md'
                : './docs/getting-started.md'
              : './index.md';
  }, [page, family, component, collection, zh, studio, slug]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page, family, collection, studio]);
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
      <header className="mast site:border-b site:border-b-border site:bg-card">
        <div className="shell mast-inner site:mx-auto site:flex site:items-center">
          <Link
            variant="plain"
            href="#/playground"
            className="wordmark site:gap-2.5 site:text-[23px] site:font-extrabold site:tracking-[-0.04em]"
          >
            <BrandMark size={36} />
            Morphic
            <span className="version site:text-muted-foreground site:text-caption site:font-[580] site:tracking-normal site:mt-1.25">
              v{version}
            </span>
            <span className="preview-label site:text-brand site:text-caption site:font-bold site:tracking-normal site:mt-1.25">
              Next
            </span>
          </Link>
          <Navigation label={t('Main', '主导航')} value={page} items={nav} />
          <div className="tools site:flex site:items-center site:ml-auto site:gap-0.75">
            <Tooltip content={zh ? 'English' : '简体中文'}>
              <Button size="compact" iconLabel={zh ? 'English' : '简体中文'} onClick={toggleLocale}>
                <Icon name="languages" size={19} />
              </Button>
            </Tooltip>
            <Appearance />
            <span className="divider site:w-px site:h-4.5 site:my-0 site:mx-3.5 site:bg-border" />
            <Link
              variant="plain"
              className="github site:text-body site:font-[670] site:gap-1.25 site:min-h-10"
              endIcon={<Icon name="arrow-up-right" size={15} />}
              aria-label="GitHub"
              href={repo}
              target="_blank"
              rel="noreferrer"
            >
              <span>GitHub</span>
            </Link>
          </div>
        </div>
      </header>
      <main
        id="content"
        className={collection ? 'shell shell-collection site:mx-auto' : 'shell site:mx-auto'}
        tabIndex={-1}
      >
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
            <div className="route-progress site:text-muted-foreground site:py-12.5 site:min-h-[55vh]">
              <LoadingIndicator label={t('Loading…', '加载中…')} />
            </div>
          }
        >
          {(page === 'components' || page === 'docs') && (
            <Reference
              guide={page === 'docs' ? (slug === 'cdn' || slug === 'registry' ? slug : 'git') : undefined}
              current={component}
              collection={collection}
              reduce={reduce}
              setReduce={updateReduce}
            />
          )}
          {page === 'showcase' && (studio ? <Studio key={exampleKey} preset={exampleKey} /> : <Showcase />)}
        </Suspense>
      </main>
      <footer className="shell foot site:mx-auto site:flex site:items-center site:flex-wrap">
        <span className="site:flex site:items-center site:mr-auto site:gap-1.5">
          <BrandMark size={23} />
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
