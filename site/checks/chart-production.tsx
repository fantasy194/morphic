import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MorphicChart, type MorphicChartPoint, type MorphicChartRange } from '../../src/chart.js';
import '../../src/tokens.css';
import '../../src/chart.css';

const data: MorphicChartPoint[] = [
  { id: 'a', label: 'Mon', values: { tasks: -2 } },
  { id: 'b', label: 'Tue', values: { tasks: 0 } },
  { id: 'c', label: 'Wed', values: { tasks: null } },
  { id: 'd', label: 'Thu', values: { tasks: 8 } },
];
const series = [{ id: 'tasks', label: 'Tasks' }];
const stackedData: MorphicChartPoint[] = [
  { id: 'a', label: 'Mon', values: { added: 4, reopened: 2, completed: -3 } },
  { id: 'b', label: 'Tue', values: { added: 1, reopened: null, completed: -2 } },
  { id: 'c', label: 'Wed', values: { added: 0, reopened: 0, completed: 0 } },
  { id: 'd', label: 'Thu', values: { added: null, reopened: null, completed: null } },
];
const stackedSeries = [
  { id: 'added', label: 'Added' },
  { id: 'reopened', label: 'Reopened' },
  { id: 'completed', label: 'Completed' },
];

function Fixture() {
  const [range, setRange] = useState<MorphicChartRange>({ start: 'a', end: 'd' });
  const [proposal, setProposal] = useState('none');
  const [reverse, setReverse] = useState(false);
  const [bars, setBars] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [pointActions, setPointActions] = useState<string[]>([]);
  const [rangeActions, setRangeActions] = useState<string[]>([]);
  const [refusedPoint, setRefusedPoint] = useState('none');
  const [liveStackedData, setLiveStackedData] = useState(stackedData);
  return (
    <main style={{ maxWidth: 600, padding: 12, color: 'var(--mp-text)', background: 'var(--mp-panel)' }}>
      <button onClick={() => setReverse(!reverse)}>Reverse points</button>
      <button onClick={() => setBars(!bars)}>Change view</button>
      <div data-testid="line">
        <MorphicChart
          label="Activity trend"
          variant={bars ? 'bar' : 'line'}
          points={reverse ? [...data].reverse() : data}
          series={series}
          unit="tasks"
        />
      </div>
      <div data-testid="bars">
        <MorphicChart
          label="Activity buckets"
          points={data}
          series={series}
          unit="tasks"
          variant="bar"
          selectableRange
          range={range}
          onRangeChange={setRange}
        />
      </div>
      <div data-testid="refused">
        <MorphicChart
          label="Fixed range"
          points={data}
          series={series}
          selectableRange
          dragRange
          range={{ start: 'a', end: 'd' }}
          onRangeChange={(next) => setProposal(`${next.start}-${next.end}`)}
          selectedPointId={null}
          onPointSelect={(point) => setRefusedPoint(point.id)}
        />
      </div>
      <output data-testid="proposal">{proposal}</output>
      <output data-testid="refused-point">{refusedPoint}</output>
      <div data-testid="stacked">
        <MorphicChart
          label="Stacked activity"
          variant="bar"
          stacked
          points={liveStackedData}
          series={stackedSeries}
          unit="tasks"
          selectableRange
          dragRange
          onRangeChange={(next) => setRangeActions((actions) => [...actions, `${next.start}-${next.end}`])}
          selectedPointId={selected}
          onPointSelect={(point) => {
            setSelected(point.id);
            setPointActions((actions) => [...actions, point.id]);
          }}
        />
      </div>
      <output data-testid="point-actions">{pointActions.join(',')}</output>
      <output data-testid="range-actions">{rangeActions.join(',')}</output>
      <div data-testid="empty">
        <MorphicChart
          label="Empty"
          points={[{ id: 'x', label: 'X', values: { tasks: null } }]}
          series={series}
          selectable
          dragRange
        />
      </div>
      <div data-testid="single">
        <MorphicChart
          label="Single point"
          points={[{ id: 'x', label: 'Only', values: { tasks: 3 } }]}
          series={series}
          selectable
          dragRange
        />
      </div>
      <div data-testid="long-labels">
        <MorphicChart
          label="Long date labels"
          points={Array.from({ length: 7 }, (_, index) => ({
            id: String(index),
            label: `2026-12-${22 + index}`,
            values: { tasks: index + 1 },
          }))}
          series={series}
          unit="tasks"
        />
      </div>
      <div data-testid="large-values">
        <MorphicChart
          label="Large values"
          points={[
            { id: 'a', label: 'Start', values: { tasks: 1200000 } },
            { id: 'b', label: 'End', values: { tasks: 2600000 } },
          ]}
          series={series}
          unit="tasks"
        />
      </div>
      <div data-testid="small-values">
        <MorphicChart
          label="Small values"
          points={[
            { id: 'a', label: 'Start', values: { tasks: 0.0000123 } },
            { id: 'b', label: 'End', values: { tasks: 0.0000456 } },
          ]}
          series={series}
        />
      </div>
      <button onClick={() => setLiveStackedData([])}>Remove live data</button>
      <button onClick={() => setLiveStackedData(stackedData)}>Restore live data</button>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Fixture />);
