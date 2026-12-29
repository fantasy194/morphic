import { useContext, useState } from 'react';
import {
  Icon,
  Accordion,
  Button,
  CodeBlock,
  Link,
  SectionHeader,
  Surface,
  Switch,
  useMotion,
} from '@fantasy194/morphic';
import { Demo, language, route, useText } from './commons';
import LiquidInput from './examples/LiquidInput';
import FluidSearch from './examples/FluidSearch';
import LiquidTokens from './examples/LiquidTokens';
import MagneticStepper from './examples/MagneticStepper';
import AdaptiveValidation from './examples/AdaptiveValidation';
import AIComposer from './examples/AIComposer';
import Tasks from './recipes/Tasks';
import tasksCode from './recipes/Tasks.tsx?raw';
import tasksStyle from './recipes/tasks.css?raw';
import Activity from './recipes/Activity';
import activityCode from './recipes/Activity.tsx?raw';
import activityStyle from './recipes/activity.css?raw';

const patterns = [
  { name: 'LiquidInput', Example: LiquidInput, en: 'Clear a field', zh: '清空文本', api: 'Input clearable' },
  {
    name: 'FluidSearch',
    Example: FluidSearch,
    en: 'Filter results',
    zh: '筛选搜索结果',
    api: 'Input filters',
  },
  {
    name: 'AdaptiveValidation',
    Example: AdaptiveValidation,
    en: 'Validate an email',
    zh: '校验邮箱',
    api: 'Input status',
  },
  { name: 'LiquidTokens', Example: LiquidTokens, en: 'Edit labels', zh: '编辑标签', api: 'LiquidTokens' },
  {
    name: 'MagneticStepper',
    Example: MagneticStepper,
    en: 'Adjust an estimate',
    zh: '调整预估工时',
    api: 'MagneticStepper',
  },
  {
    name: 'AIComposer',
    Example: AIComposer,
    en: 'Insert a prompt',
    zh: '插入提示词',
    api: 'Composer suggestions',
  },
];

function RecipeSource({
  title,
  name,
  source,
  styles,
}: {
  title: string;
  name: string;
  source: string;
  styles: string;
}) {
  const locale = useContext(language) ? 'zh' : 'en';
  return (
    <Accordion
      headingLevel={2}
      className="task-source"
      items={[
        {
          value: name,
          title,
          content: (
            <div>
              <CodeBlock language={locale} label={name + '.tsx'} code={source} />
              <CodeBlock language={locale} label={name.toLowerCase() + '.css'} code={styles} />
            </div>
          ),
        },
      ]}
    />
  );
}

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
      <Link
        variant="plain"
        href="#/components"
        className="family-link collection-back"
        startIcon={<Icon name="chevron-left" size={16} />}
      >
        {t('Components', '组件')}
      </Link>
      <SectionHeader
        className="page-heading family-heading"
        title={data ? 'Morphic Data' : 'Morphic Input'}
        headingLevel={1}
        description={
          <p>
            {data
              ? t('Fluid interaction for structured data.', '为结构化数据设计的流体交互。')
              : t(
                  'The surface moves. Your text and caret stay sharp.',
                  '让背景随操作形变，让文字与光标保持清晰。',
                )}
          </p>
        }
        actions={
          <div className="lab-tools site:flex site:items-center site:gap-5.5 site:pt-1.5">
            <Switch
              size="compact"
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
              <Icon name="rotate-ccw" size={15} />
              {data ? t('Reset tasks', '重置任务') : t('Reset examples', '重置示例')}
            </Button>
          </div>
        }
      />
      {data ? (
        <>
          <section className="task-example">
            <SectionHeader
              className="section-heading site:flex site:items-center site:justify-between site:gap-2.5"
              title={t('Project tasks', '项目任务')}
              actions={
                <Link
                  variant="plain"
                  href={route('MorphicTable')}
                  endIcon={<Icon name="arrow-right" size={16} />}
                >
                  {t('Table API', '表格 API')}
                </Link>
              }
            />
            <Tasks key={version + (zh ? 'zh' : 'en')} locale={zh ? 'zh' : 'en'} />
            <p className="task-instructions site:text-muted-foreground site:text-label site:leading-[1.65] site:mt-3.5 site:mr-0.5 site:mb-3.5 site:ml-0.5">
              {t(
                'Double-click a task name to edit. Drag a column grip to reorder or group. Open a row menu for actions. Changes stay in this example.',
                '双击任务名编辑。拖动列柄可重新排序或分组，打开行菜单可更新进度。所有改动仅在本示例中生效。',
              )}
            </p>
          </section>
          <RecipeSource
            name="Tasks"
            title={t('Project table source', '项目任务表源码')}
            source={tasksCode}
            styles={tasksStyle}
          />
          <Activity key={version} locale={zh ? 'zh' : 'en'} />
          <RecipeSource
            name="Activity"
            title={t('Project activity source', '项目动态源码')}
            source={activityCode}
            styles={activityStyle}
          />
        </>
      ) : (
        <section
          aria-label={t('Input patterns', '输入交互')}
          className="examples-grid inputs-grid site:grid site:gap-4"
          key={version}
        >
          {patterns.map(({ name, Example, en, zh, api }) => (
            <Surface as="article" radius={16} key={name}>
              <h2>
                <Link variant="plain" href={route(name)} endIcon={<Icon name="code-xml" size={17} />}>
                  {t(en, zh)}
                </Link>
              </h2>
              <code className="pattern-api site:mt-1 site:text-caption site:text-muted-foreground">
                {api}
              </code>
              <Demo name={name} component={Example} />
            </Surface>
          ))}
        </section>
      )}
      <div className="family-links site:flex site:items-center site:gap-y-2.5 site:gap-x-6 site:flex-wrap site:mt-6.5">
        <Link
          variant="plain"
          className="family-link"
          href={route(data ? 'MorphicChart' : 'Calendar')}
          endIcon={<Icon name="arrow-right" size={16} />}
        >
          {data ? t('Explore charts', '查看图表') : t('Choose dates and times', '选择日期和时间')}
        </Link>
        {data && (
          <Link
            variant="plain"
            className="family-link"
            href={route('MorphicTimeline')}
            endIcon={<Icon name="arrow-right" size={16} />}
          >
            {t('Explore the timeline', '查看时间线')}
          </Link>
        )}
        {!data && (
          <Link
            variant="plain"
            className="family-link"
            href={route('Input')}
            endIcon={<Icon name="arrow-right" size={16} />}
          >
            {t('All Input examples', '查看 Input 的所有示例')}
          </Link>
        )}
        <Link
          variant="plain"
          className="family-link"
          href={data ? './docs/data.md' : './docs/inputs.md'}
          endIcon={<Icon name="arrow-right" size={16} />}
        >
          {data ? t('Morphic Data guide', 'Morphic Data 指南') : t('Input design guide', '输入设计指南')}
        </Link>
        <Link
          variant="plain"
          className="family-link"
          href={data ? '#/components/inputs' : '#/components/data'}
          endIcon={<Icon name="arrow-right" size={16} />}
        >
          {data
            ? t('Try the input controls', '体验输入组件')
            : t('Open the project task table', '打开项目任务表')}{' '}
        </Link>
      </div>
    </>
  );
}
