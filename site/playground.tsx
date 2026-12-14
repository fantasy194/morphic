import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  ArrowRight,
  CodeXml,
  Droplets,
  Eye,
  EyeOff,
  MoveHorizontal,
  Play,
  RotateCcw,
  Shapes,
} from 'lucide-react';
import {
  Dialog,
  FusionPair,
  Input,
  RollingNumber,
  SegmentedControl,
  Select,
  Switch,
  useMotion,
  useSpring,
} from '@fantasy194/morphic';
import { fillet, materialDefaults, threshold } from '@fantasy194/morphic/core';
import { catalog, Code, Demo, route, title, useText } from './commons';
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
import SourceToast from './examples/SourceToast';
import MetaballLoader from './examples/MetaballLoader';
import InputExample from './examples/Input';
import Button from './examples/Button';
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
  Button,
  Accordion,
};

export type Material = { -readonly [K in keyof typeof materialDefaults]: number };
type LabProps = {
  material: Material;
  onChange: (value: Material) => void;
  reduce: boolean;
  setReduce: (value: boolean) => void;
};
const initial = 102;
const clamp = (x: number) => Math.min(215, Math.max(34, Math.round(x)));
const decimals = { minimumFractionDigits: 2, maximumFractionDigits: 2 };

function Range({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  showValue = true,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  showValue?: boolean;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const percent = ((value - min) * 100) / (max - min);
  return (
    <div className="range">
      <div>
        <label htmlFor={id}>{label}</label>
        {showValue && (
          <span aria-hidden="true">
            <RollingNumber value={value} format={step < 1 ? decimals : undefined} stagger={10} />
            {suffix && <span className="unit">{suffix}</span>}
          </span>
        )}
      </div>
      <input
        type="range"
        id={id}
        min={min}
        max={max}
        value={value}
        step={step}
        aria-valuetext={suffix ? value + ' ' + suffix : undefined}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        style={{ '--fill': percent + '%' } as CSSProperties}
      />
    </div>
  );
}

// The numeric editor doubles as a real Input preview next to the slider.
// Preserve an unfinished decimal while typing and commit it on blur.
function SuperellipseControl({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const t = useText();
  const [draft, setDraft] = useState<string | null>(null);
  const limits = { min: 2, max: 5, step: 0.1 };
  return (
    <div className="shape-control">
      <Range
        label={t('Superellipse', '超椭圆')}
        {...limits}
        showValue={false}
        value={value}
        onChange={onChange}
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

function Grab({ x }: { x: number }) {
  return (
    <g transform={`translate(${x}, 79)`} fill="var(--blob-ink)">
      {[-1, 1].map((col) =>
        [-1, 0, 1].map((row) => <circle key={col + ':' + row} cx={col * 2.55} cy={row * 5} r="1.22" />),
      )}
    </g>
  );
}

function Field({
  distance,
  setDistance,
  geometry,
  fields,
}: {
  distance: number;
  setDistance: (distance: number) => void;
  geometry: boolean;
  fields: boolean;
}) {
  const t = useText();
  const { radius, attraction, fusionBlur } = useMotion();
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; distance: number; original: number; sign: number } | null>(
    null,
  );
  const animated = useSpring(distance, { immediate: dragging, precision: 0.02 });
  const d = Math.max(24, Math.min(224, animated));
  const a = 181.5 - d / 2,
    b = a + d;
  const g = geometry ? fillet(a, 79, 52, b, 79, 43, radius) : null;
  const id = 'lab-' + useId().replace(/[^\w-]/g, '');
  const pointerX = (event: PointerEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM();
    return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()).x : 0;
  };
  const cancel = (id?: number) => {
    const grab = drag.current;
    if (grab && (id === undefined || id === grab.id)) {
      drag.current = null;
      setDragging(false);
      setDistance(grab.original);
    }
  };
  const state = geometry
    ? g
      ? t('Fused', '已融合')
      : t('Separate', '已分离')
    : t('Alpha threshold', '透明度阈值');
  return (
    <>
      <svg
        data-testid="lab"
        className="lab-field"
        viewBox="0 0 354 158"
        role="slider"
        aria-label={t('Drag distance', '拖动圆心间距')}
        tabIndex={0}
        aria-valuemin={34}
        aria-valuemax={215}
        aria-valuenow={distance}
        aria-valuetext={distance + ' px'}
        onPointerDown={(event) => {
          if (drag.current || event.button !== 0 || !event.isPrimary) return;
          const x = pointerX(event);
          drag.current = {
            id: event.pointerId,
            x,
            distance: d,
            original: distance,
            sign: x < 181.5 ? -1 : 1,
          };
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.focus({ preventScroll: true });
          setDistance(clamp(d));
          setDragging(true);
        }}
        onPointerMove={(event) => {
          const grab = drag.current;
          if (!grab || grab.id !== event.pointerId) return;
          setDistance(clamp(grab.distance + 2 * grab.sign * (pointerX(event) - grab.x)));
        }}
        onPointerUp={(event) => {
          if (event.pointerId !== drag.current?.id) return;
          drag.current = null;
          setDragging(false);
          // Only the geometric renderer has an exact break distance.
          const cutoff = threshold(52, 43, radius);
          if (geometry && attraction && Math.abs(distance - cutoff) < attraction * 10) {
            setDistance(clamp(cutoff - 15 * attraction));
          }
        }}
        onPointerCancel={(event) => cancel(event.pointerId)}
        onLostPointerCapture={(event) => cancel(event.pointerId)}
        onKeyDown={(event) => {
          const step = event.shiftKey ? 10 : 2;
          if (event.key === 'Escape') {
            cancel();
            return;
          }
          const next: Record<string, number> = {
            ArrowDown: distance - step,
            ArrowLeft: distance - step,
            ArrowUp: distance + step,
            ArrowRight: distance + step,
            Home: 34,
            End: 215,
          };
          if (event.key in next) {
            event.preventDefault();
            setDistance(clamp(next[event.key]));
          }
        }}
      >
        {!geometry && (
          <defs>
            <filter id={id} x="-30%" y="-45%" width="160%" height="190%" colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation={radius * 0.2 + 2.4} />
              <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 25 -11" />
              <feGaussianBlur stdDeviation={fusionBlur * 0.35} />
            </filter>
          </defs>
        )}
        {fields && (
          <g fill="none" className="orbits" strokeWidth=".65" strokeDasharray="2 3">
            <circle cx={a} cy="79" r={52 + 10 + attraction * 13} />
            <circle cx={b} cy="79" r={43 + 10 + attraction * 13} />
            <path d={`M${a} 79H${b}`} />
          </g>
        )}
        {geometry ? (
          <FusionPair x1={a} y1={79} r1={52} x2={b} y2={79} r2={43} fill="var(--blob)" />
        ) : (
          <g fill="var(--blob)" filter={`url(#${id})`}>
            <circle cx={a} cy="79" r="52" />
            <circle cx={b} cy="79" r="43" />
          </g>
        )}
        <Grab x={a} />
        <Grab x={b} />
      </svg>
      <div className="stage-footer">
        <span>
          <MoveHorizontal size={17} />
          {t('Drag to separate', '拖动分离')}
        </span>
        <span className="lab-status">
          <i />
          {state}
          {geometry && g && (
            <span>
              {' '}
              · {t('Neck', '连接宽度')} {Math.round(g.neck)} px
            </span>
          )}
        </span>
      </div>
    </>
  );
}

function Lab({ material, onChange }: Pick<LabProps, 'material' | 'onChange'>) {
  const t = useText();
  const { reducedMotion } = useMotion();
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
  return (
    <section className="lab" aria-label={t('Physics lab', '物理实验室')}>
      <div className="stage">
        <div className="stage-header">
          <SegmentedControl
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
                    <Shapes size={15} />
                    {t('Geometry', '几何')}
                  </>
                ),
              },
              {
                value: 'filter',
                label: (
                  <>
                    <Droplets size={15} />
                    {t('Filter', '滤镜')}
                  </>
                ),
              },
            ]}
          />
          <div className="stage-actions">
            <button
              type="button"
              className="icon-button"
              title={fieldLabel}
              aria-label={fieldLabel}
              aria-pressed={fields}
              onClick={() => setFields(!fields)}
            >
              {fields ? <Eye size={18} /> : <EyeOff size={18} />}
            </button>
            <button type="button" className="replay" onClick={animate}>
              <Play size={15} fill="currentColor" />
              {reducedMotion ? t('Step', '切换') : t('Replay', '重播')}
            </button>
          </div>
        </div>
        <Field distance={distance} setDistance={changeDistance} geometry={geometry} fields={fields} />
      </div>
      <div className="parameters">
        <div className="params-head">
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
          <button type="button" className="reset" onClick={reset}>
            <RotateCcw size={14} />
            {t('Reset', '重置')}
          </button>
        </div>
        <Range
          label={t('Distance', '圆心间距')}
          value={distance}
          min={34}
          max={215}
          suffix="px"
          onChange={changeDistance}
        />
        <Range
          label={geometry ? t('Fillet radius', '内凹圆角半径') : t('Filter spread', '滤镜范围')}
          min={3}
          max={36}
          value={material.radius}
          suffix={geometry ? 'px' : ''}
          onChange={(radius) => onChange({ ...material, radius })}
        />
        <Range
          label={t('Fusion blur', '融合柔焦')}
          min={0}
          max={10}
          value={material.fusionBlur}
          suffix="px"
          onChange={(fusionBlur) => onChange({ ...material, fusionBlur })}
        />
        <Range
          label={t('Attraction', '吸引力')}
          min={0}
          max={100}
          value={Math.round(material.attraction * 100)}
          suffix="%"
          onChange={(v) => onChange({ ...material, attraction: v / 100 })}
        />
        <Range
          label={t('Stiffness', '弹簧刚度')}
          min={70}
          max={560}
          value={material.stiffness}
          onChange={(stiffness) => onChange({ ...material, stiffness })}
        />
        <Range
          label={t('Damping', '阻尼比')}
          min={0.25}
          max={1.2}
          step={0.01}
          value={material.damping}
          onChange={(damping) => onChange({ ...material, damping })}
        />
        <SuperellipseControl
          value={material.superellipse}
          onChange={(superellipse) => onChange({ ...material, superellipse })}
        />
      </div>
    </section>
  );
}

export function Playground({ material, onChange, reduce, setReduce }: LabProps) {
  const t = useText();
  const { reducedMotion } = useMotion();
  const config = `import { Input, LiquidSlider, MotionProvider } from '@fantasy194/morphic';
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
      <LiquidSlider label="Intensity" defaultValue={100} />
      <Input label="Collection name" placeholder="Evening mix" />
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
          <Dialog
            trigger={
              <>
                <CodeXml size={17} />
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
            <Code code={config} />
          </Dialog>
        </div>
      </div>
      <Lab material={material} onChange={onChange} />
      <section className="highlights" aria-labelledby="featured">
        <div className="section-heading">
          <h2 id="featured">{t('Components', '组件体验')}</h2>
          <a href={route(catalog[0].name)}>
            {t(`All ${catalog.length} components`, `查看全部 ${catalog.length} 个组件`)}{' '}
            <ArrowRight size={16} />
          </a>
        </div>
        <div className="examples-grid">
          {Object.entries(featured).map(([name, Example]) => (
            <article key={name}>
              <h3>
                <a href={route(name)}>
                  {title(name)} <CodeXml size={17} />
                </a>
              </h3>
              <Demo name={name} component={Example} />
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
