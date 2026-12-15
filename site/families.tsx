import { useContext, useState } from 'react';
import { ArrowRight, ChevronLeft, CodeXml, RotateCcw } from 'lucide-react';
import { Accordion, Button, CodeBlock, Link, Surface, Switch, useMotion } from '@fantasy194/morphic';
import { Demo, language, route, title, useText } from './commons';
import LiquidInput from './examples/LiquidInput';
import FluidSearch from './examples/FluidSearch';
import LiquidTokens from './examples/LiquidTokens';
import MagneticStepper from './examples/MagneticStepper';
import AdaptiveValidation from './examples/AdaptiveValidation';
import AIComposer from './examples/AIComposer';
import Tasks from './recipes/Tasks';
import tasksCode from './recipes/Tasks.tsx?raw';
import tasksStyle from './recipes/tasks.css?raw';

const inputs = {
  LiquidInput,
  FluidSearch,
  LiquidTokens,
  MagneticStepper,
  AdaptiveValidation,
  AIComposer,
};

export default function Families({
  page,
  reduce,
  setReduce,
}: {
  page: 'inputs' | 'data';
  reduce: boolean;
  setReduce: (v: boolean) => void;
}) {
  const zh = useContext(language);
  const t = useText();
  const { reducedMotion } = useMotion();
  const [version, setVersion] = useState(0);
  const data = page === 'data';
  return (
    <>
      <Link variant="plain" href="#/components" className="family-link collection-back">
        <ChevronLeft size={16} />
        {t('Components', '组件')}
      </Link>
      <header className="page-heading family-heading">
        <div>
          <h1>{data ? 'Morphic Data' : 'Morphic Input'}</h1>
          <p>
            {data
              ? t('Fluid interaction for structured data.', '为结构化数据设计的流体交互。')
              : t(
                  'The surface moves. Your text and caret stay sharp.',
                  '让背景随操作形变，让文字与光标保持清晰。',
                )}
          </p>
        </div>
        <div className="lab-tools">
          <Switch
            label={
              reducedMotion && !reduce
                ? t('Reduced by system', '系统已减少动效')
                : t('Reduce motion', '减少动效')
            }
            checked={reducedMotion}
            disabled={reducedMotion && !reduce}
            onCheckedChange={setReduce}
          />
          <Button variant="ghost" size="compact" className="reset" onClick={() => setVersion((n) => n + 1)}>
            <RotateCcw size={15} />
            {data ? t('Reset tasks', '重置任务') : t('Reset examples', '重置示例')}
          </Button>
        </div>
      </header>
      {data ? (
        <>
          <section className="task-example">
            <div className="section-heading">
              <h2>{t('Project tasks', '项目任务')}</h2>
              <Link variant="plain" href={route('MorphicTable')}>
                {t('Table API', '表格 API')} <ArrowRight size={16} />
              </Link>
            </div>
            <Tasks key={version + (zh ? 'zh' : 'en')} locale={zh ? 'zh' : 'en'} />
            <p className="task-instructions">
              {t(
                'Double-click a task name to edit. Drag a column grip to reorder or group. Open a row menu for actions. Changes stay in this example.',
                '双击任务名编辑。拖动列柄可重新排序或分组，打开行菜单可更新进度。所有改动仅在本示例中生效。',
              )}
            </p>
          </section>
          <Accordion
            headingLevel={2}
            className="task-source"
            items={[
              {
                value: 'source',
                title: t('Project table source', '项目任务表源码'),
                content: (
                  <div>
                    <CodeBlock language={zh ? 'zh' : 'en'} label="Tasks.tsx" code={tasksCode} />
                    <CodeBlock language={zh ? 'zh' : 'en'} label="tasks.css" code={tasksStyle} />
                  </div>
                ),
              },
            ]}
          />
        </>
      ) : (
        <section
          aria-label={t('Input patterns', '输入交互')}
          className="examples-grid inputs-grid"
          key={version}
        >
          {Object.entries(inputs).map(([name, Example]) => (
            <Surface as="article" radius={16} key={name}>
              <h2>
                <Link variant="plain" href={route(name)}>
                  {title(name)}
                  <CodeXml size={17} />
                </Link>
              </h2>
              <Demo name={name} component={Example} />
            </Surface>
          ))}
        </section>
      )}
      <div className="family-links">
        <Link variant="plain" className="family-link" href={data ? './docs/data.md' : './docs/inputs.md'}>
          {data ? t('Morphic Data guide', 'Morphic Data 指南') : t('Input design guide', '输入设计指南')}{' '}
          <ArrowRight size={16} />
        </Link>
        <Link
          variant="plain"
          className="family-link"
          href={data ? '#/components/inputs' : '#/components/data'}
        >
          {data
            ? t('Try the input controls', '体验输入组件')
            : t('Open the project task table', '打开项目任务表')}{' '}
          <ArrowRight size={16} />
        </Link>
      </div>
    </>
  );
}
