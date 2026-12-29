import { useEffect, useState } from 'react';
import { Button, CodeBlock, Link, LoadingIndicator } from '@fantasy194/morphic';
import { useLocale, useText } from './commons';
import { LazyContent } from './lazy-content';

const sources = import.meta.glob<string>('./examples/*.tsx', {
  import: 'default',
  query: '?raw',
});

export default function ExampleCode({ file, install }: { file: string; install: boolean }) {
  const locale = useLocale();
  if (install)
    return (
      <RegistryInstall
        name={file
          .split('/')
          .pop()!
          .replace(/\.tsx$/, '')}
      />
    );
  return (
    <LazyContent load={sources[file]}>
      {(code) => <CodeBlock language={locale} code={code.trimEnd()} label="TSX" />}
    </LazyContent>
  );
}

type Recipe = { items: string[]; source: string };
let recipeRequest: Promise<Record<string, Recipe>> | undefined;
function loadRecipes() {
  recipeRequest ??= fetch(new URL('./r/examples.json', document.baseURI))
    .then(async (response) => {
      if (!response.ok) throw new Error('Registry unavailable');
      return (await response.json()) as Record<string, Recipe>;
    })
    .catch((error) => {
      recipeRequest = undefined;
      throw error;
    });
  return recipeRequest;
}

function RegistryInstall({ name }: { name: string }) {
  const t = useText();
  const locale = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [recipes, setRecipes] = useState<Record<string, Recipe> | null>();
  useEffect(() => {
    let active = true;
    loadRecipes().then(
      (result) => {
        if (active) setRecipes(result);
      },
      () => {
        if (active) setRecipes(null);
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);
  if (recipes === undefined) return <LoadingIndicator label={t('Loading source', '正在加载源码')} />;
  const recipe = recipes?.[name];
  if (
    !Array.isArray(recipe?.items) ||
    !recipe.items.length ||
    typeof recipe.source !== 'string' ||
    !recipe.source.trim() ||
    !recipe.items.every((id) => typeof id === 'string' && /^[a-z][a-z0-9-]*$/.test(id))
  ) {
    return (
      <div className="site:flex site:items-center site:gap-4">
        <p role="alert">{t('The install example is unavailable.', '暂时无法获取安装示例。')}</p>
        <Button
          variant="outline"
          onClick={() => {
            recipeRequest = undefined;
            setRecipes(undefined);
            setAttempt(attempt + 1);
          }}
        >
          {t('Retry', '重试')}
        </Button>
      </div>
    );
  }
  const urls = recipe.items.map((id) => new URL('./r/' + id + '.json', document.baseURI).href);
  return (
    <section
      className="site:grid site:min-w-0 site:gap-4 site:text-body"
      aria-label={t('Install source', '安装源码')}
    >
      <p>
        {t(
          'In a project configured for shadcn, run this command while the preview server is running. Inspect any shared files before replacing them. ',
          '在已配置 shadcn 的项目中运行下方命令。请保持预览服务运行，覆盖共享文件前先检查本地修改。',
        )}
        <Link href="./docs/registry.md">{t('Registry guide', '安装指南')}</Link>
      </p>
      <CodeBlock language={locale} label="Terminal" code={`npx shadcn@4.24.1 add ${urls.join(' ')}`} />
      <p>
        {t(
          'Copy this example. Adjust the import paths if you use a custom UI alias.',
          '复制下面的示例。若项目配置了自定义 UI 别名，请相应调整导入路径。',
        )}
      </p>
      <CodeBlock language={locale} label="TSX" code={recipe.source.trimEnd()} />
    </section>
  );
}
