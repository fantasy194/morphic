import { useEffect, useRef, useState } from 'react';
import {
  Icon,
  Checkbox,
  Dialog,
  FusionField,
  Input,
  Button,
  CodeBlock,
  Link,
  Surface,
  Slider,
  RadioGroup,
  Select,
  Switch,
  Tooltip,
  useMotion,
} from '@fantasy194/morphic';
import { materialDefaults } from '@fantasy194/morphic/core';
import { Demo, route, useLocale, useText } from './commons';
import { components, componentTitle } from './component-index';
import LiquidSlider from './examples/LiquidSlider';
import RollingNumberExample from './examples/RollingNumber';
import GooeyTabs from './examples/GooeyTabs';
import SharedElement from './examples/SharedElement';
import Stagger from './examples/Stagger';
import SelectExample from './examples/Select';
import ChatComposer from './examples/ChatComposer';
import GooeyDraggable from './examples/GooeyDraggable';
import FilterChips from './examples/FilterChips';
import LiquidMenu from './examples/LiquidMenu';
import SourceToast from './examples/SourceToastSingle';
import MetaballLoader from './examples/MetaballLoader';
import InputExample from './examples/Input';
import ButtonExample from './examples/Button';
import Accordion from './examples/Accordion';

const featured = {
  Select: SelectExample,
  LiquidSlider,
  GooeyTabs,
  LiquidMenu,
  GooeyDraggable,
  MetaballLoader,
  ChatComposer,
  FilterChips,
  SourceToast,
  RollingNumber: RollingNumberExample,
  SharedElement,
  Stagger,
  Input: InputExample,
  Button: ButtonExample,
  Accordion,
};

export type Material = { -readonly [K in keyof typeof materialDefaults]: number };
type LabProps = {
  feedback: number;
  setFeedback: (n: number) => void;
  material: Material;
  onChange: (value: Material) => void;
  reduce: boolean;
  setReduce: (value: boolean) => void;
};
const initial = 102;
// The numeric editor doubles as a real Input preview next to the slider.
// Preserve an unfinished decimal while typing and commit it on blur.
function SuperellipseControl({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const t = useText();
  const [draft, setDraft] = useState<string | null>(null);
  const limits = { min: 2, max: 5, step: 0.1 };
  return (
    <div className="shape-control site:grid site:gap-4.5 site:items-center">
      <Slider
        label={t('Superellipse', '超椭圆')}
        {...limits}
        showValue={false}
        value={value}
        onValueChange={onChange}
      />
      <Input
        type="number"
        aria-label={t('Superellipse exponent', '超椭圆指数')}
        inputMode="decimal"
        {...limits}
        value={draft ?? value.toFixed(1)}
        onChange={(event) => {
          const input = event.currentTarget;
          setDraft(input.value);
          if (input.validity.valid && Number.isFinite(input.valueAsNumber)) onChange(input.valueAsNumber);
        }}
        onBlur={(event) => {
          const n = event.currentTarget.valueAsNumber;
          if (Number.isFinite(n))
            onChange(Math.min(limits.max, Math.max(limits.min, Math.round(n * 10) / 10)));
          setDraft(null);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
      />
    </div>
  );
}

function Lab({ material, onChange, feedback, setFeedback, reduce, setReduce }: LabProps) {
  const t = useText();
  const { reducedMotion } = useMotion();
  const [checked, setChecked] = useState(true);
  const [distance, setDistance] = useState(initial);
  const [geometry, setGeometry] = useState(true);
  const [fields, setFields] = useState(true);
  const replay = useRef<number | undefined>(undefined);
  const stop = () => {
    window.clearTimeout(replay.current);
    replay.current = undefined;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (reducedMotion) stop();
  }, [reducedMotion]);
  const changeDistance = (value: number) => {
    stop();
    setDistance(value);
  };
  const reset = () => {
    changeDistance(initial);
    setGeometry(true);
    setFields(true);
    setFeedback(1);
    setChecked(true);
    onChange({ ...materialDefaults });
  };
  const animate = () => {
    stop();
    if (reducedMotion) {
      setDistance(distance > 145 ? initial : 195);
      return;
    }
    const target = distance;
    setDistance(target < 145 ? 195 : initial);
    replay.current = window.setTimeout(() => {
      replay.current = undefined;
      setDistance(target);
    }, 580);
  };
  const fieldLabel = fields ? t('Hide fields', '隐藏范围') : t('Show fields', '显示范围');
  // Shape belongs to the entire interface, independent of the motion preset.
  const { superellipse, ...balanced } = materialDefaults;
  const presets = [
    { value: 'balanced', label: t('Balanced', '均衡'), settings: balanced },
    {
      value: 'elastic',
      label: t('Elastic', '弹性'),
      settings: { attraction: 0.48, stiffness: 430, damping: 0.48, radius: 12, fusionBlur: 3 },
    },
    {
      value: 'viscous',
      label: t('Viscous', '黏稠'),
      settings: { attraction: 0.92, stiffness: 148, damping: 0.89, radius: 28, fusionBlur: 7 },
    },
  ];
  const preset = presets.find(({ settings }) =>
    (Object.keys(settings) as (keyof typeof balanced)[]).every((key) => material[key] === settings[key]),
  );
  const options = presets.map(({ value, label }) => ({ value, label }));
  const locale = useLocale();
  const config = `import type { CSSProperties } from 'react';
import { FusionField, Input, MotionProvider, Slider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

export default function Example() {
  return (
    <MotionProvider
      stiffness={${material.stiffness}}
      damping={${material.damping}}
      radius={${material.radius}}
      fusionBlur={${material.fusionBlur}}
      superellipse={${material.superellipse}}
      attraction={${material.attraction}}${reduce ? '\n      reducedMotion' : ''}
    >
      <div style={{ '--mp-feedback': ${feedback} } as CSSProperties}>
        <FusionField label="Drag distance" defaultValue={${distance}} renderer="${geometry ? 'geometry' : 'filter'}"${fields ? ' showFields' : ''} minDistance={0} />
        <Slider magneticStop label="Intensity" defaultValue={100} />
        <Input label="Collection name" placeholder="Evening mix" />
      </div>
    </MotionProvider>
  );
}`;

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Liquid Motion</h1>
          <p>
            {t(
              'Drag the circles apart. Switch materials to change how they rejoin.',
              '拖开双圆，切换材质，观察它们如何重新融合。',
            )}
          </p>
        </div>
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
          <Dialog
            trigger={
              <>
                <Icon name="code-xml" size={17} />
                {t('View code', '查看代码')}
              </>
            }
            title={t('Motion settings', '动效配置')}
            closeLabel={t('Close', '关闭')}
            description={t(
              'Use these settings for every component inside the provider.',
              '将当前参数应用到容器内的所有组件。',
            )}
          >
            <CodeBlock language={locale} code={config} />
          </Dialog>
        </div>
      </div>
      <Surface
        as="section"
        radius={28}
        bordered={false}
        className="lab site:grid site:overflow-hidden"
        aria-label={t('Physics lab', '物理实验室')}
      >
        <div className="stage">
          <div className="stage-header site:flex site:items-center site:justify-between site:gap-2.5">
            <RadioGroup
              segmented
              label={t('Renderer', '渲染模式')}
              value={geometry ? 'geometry' : 'filter'}
              onValueChange={(value) => {
                stop();
                setGeometry(value === 'geometry');
              }}
              items={[
                {
                  value: 'geometry',
                  label: (
                    <>
                      <Icon name="shapes" size={15} />
                      {t('Geometry', '几何')}
                    </>
                  ),
                },
                {
                  value: 'filter',
                  label: (
                    <>
                      <Icon name="droplets" size={15} />
                      {t('Filter', '滤镜')}
                    </>
                  ),
                },
              ]}
            />
            <div className="stage-actions site:flex site:items-center site:gap-2">
              <Tooltip content={fieldLabel}>
                <Button
                  size="compact"
                  iconLabel={fieldLabel}
                  aria-pressed={fields}
                  onClick={() => setFields(!fields)}
                >
                  {fields ? <Icon name="eye" size={18} /> : <Icon name="eye-off" size={18} />}
                </Button>
              </Tooltip>
              <Button size="compact" variant="secondary" className="replay" onClick={animate}>
                <Icon name="play" size={15} fill="currentColor" />
                {reducedMotion ? t('Step', '切换') : t('Replay', '重播')}
              </Button>
            </div>
          </div>
          <FusionField
            data-testid="lab"
            className="lab-field"
            label={t('Drag distance', '拖动圆心间距')}
            value={distance}
            minDistance={0}
            onValueChange={changeDistance}
            renderer={geometry ? 'geometry' : 'filter'}
            showFields={fields}
          >
            {({ overlap, neck }) => {
              const joined = neck !== null || overlap === 'partial';
              return (
                <div className="stage-footer site:flex site:items-center site:justify-between site:gap-2.5 site:text-caption site:font-semibold">
                  <span className="site:flex site:items-center site:gap-1.75">
                    <Icon name="move-horizontal" size={17} />
                    {t('Drag to separate', '拖动分离')}
                  </span>
                  <span className="lab-status site:flex site:items-center site:gap-1.75">
                    <i />
                    {overlap === 'full'
                      ? t('Fully merged', '完全融合')
                      : !geometry
                        ? t('Alpha threshold', '透明度阈值')
                        : joined
                          ? t('Fused', '已融合')
                          : t('Separate', '已分离')}
                    {neck !== null && (
                      <span>
                        {' '}
                        · {t('Neck', '连接宽度')} {Math.round(neck)} px
                      </span>
                    )}
                  </span>
                </div>
              );
            }}
          </FusionField>
        </div>
        <div className="parameters site:flex site:flex-col site:justify-between">
          <div className="params-head site:flex site:items-center site:justify-between">
            <Select
              label={t('Material', '材质')}
              value={preset?.value ?? 'custom'}
              items={
                preset
                  ? options
                  : [...options, { value: 'custom', label: t('Custom', '自定义'), disabled: true }]
              }
              onValueChange={(value) => {
                const next = presets.find((item) => item.value === value);
                if (next) {
                  onChange({ ...next.settings, superellipse: material.superellipse });
                  if (!reducedMotion && replay.current === undefined) animate();
                }
              }}
            />
            <Button size="compact" variant="ghost" className="reset" onClick={reset}>
              <Icon name="rotate-ccw" size={14} />
              {t('Reset', '重置')}
            </Button>
          </div>
          <Slider
            label={t('Distance', '圆心间距')}
            value={distance}
            min={0}
            max={215}
            suffix="px"
            onValueChange={changeDistance}
          />
          <Slider
            label={geometry ? t('Fillet radius', '内凹圆角半径') : t('Filter spread', '滤镜范围')}
            min={3}
            max={36}
            value={material.radius}
            suffix={geometry ? 'px' : ''}
            onValueChange={(radius) => onChange({ ...material, radius })}
          />
          <Slider
            label={t('Fusion blur', '融合柔焦')}
            min={0}
            max={10}
            value={material.fusionBlur}
            suffix="px"
            onValueChange={(fusionBlur) => onChange({ ...material, fusionBlur })}
          />
          <Slider
            label={t('Attraction', '吸引力')}
            min={0}
            max={100}
            value={Math.round(material.attraction * 100)}
            suffix="%"
            onValueChange={(v) => onChange({ ...material, attraction: v / 100 })}
          />
          <Slider
            label={t('Stiffness', '弹簧刚度')}
            min={70}
            max={560}
            value={material.stiffness}
            onValueChange={(stiffness) => onChange({ ...material, stiffness })}
          />
          <Slider
            label={t('Damping', '阻尼比')}
            min={0.25}
            max={1.2}
            step={0.01}
            value={material.damping}
            onValueChange={(damping) => onChange({ ...material, damping })}
          />
          <div className="feedback-control site:grid site:gap-4.5 site:items-center">
            <Slider
              label={t('Press feedback', '按压力度')}
              min={0}
              max={1.5}
              step={0.1}
              value={feedback}
              onValueChange={setFeedback}
              suffix="×"
            />
            <Checkbox label={t('Try it', '试按')} checked={checked} onCheckedChange={setChecked} />
          </div>
          <SuperellipseControl
            value={material.superellipse}
            onChange={(superellipse) => onChange({ ...material, superellipse })}
          />
        </div>
      </Surface>
    </>
  );
}

export function Playground(props: LabProps) {
  const t = useText();
  return (
    <>
      <Lab {...props} />
      <section className="highlights" aria-labelledby="featured">
        <div className="section-heading site:flex site:items-center site:justify-between site:gap-2.5">
          <h2 id="featured">{t('Components', '组件体验')}</h2>
          <Link variant="plain" href="#/components" endIcon={<Icon name="arrow-right" size={16} />}>
            {t(`All ${components.length} components`, `查看全部 ${components.length} 个组件`)}
          </Link>
        </div>
        <div className="examples-grid site:grid site:gap-4">
          {Object.entries(featured).map(([name, Example]) => (
            <Surface as="article" radius={16} key={name}>
              <h3>
                <Link variant="plain" href={route(name)} endIcon={<Icon name="code-xml" size={17} />}>
                  {componentTitle(name)}
                </Link>
              </h3>
              <Demo name={name} component={Example} />
            </Surface>
          ))}
        </div>
      </section>
    </>
  );
}
