import { MorphicChart, RollingNumber, Surface } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const values = [1, 3, 4, 7, 9, 10, 12];
  return (
    <Surface style={{ width: 'min(100%, 340px)', padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <strong>{zh ? '本周完成' : 'Completed this week'}</strong>
        <span style={{ fontSize: 26, fontWeight: 700 }}>
          <RollingNumber value={12} />{' '}
          <small style={{ fontSize: 12, color: 'var(--mp-muted)' }}>{zh ? '项' : 'tasks'}</small>
        </span>
      </div>
      <MorphicChart
        label={zh ? '本周任务趋势' : 'Weekly task trend'}
        variant="sparkline"
        points={values.map((value, index) => ({
          id: `day-${index}`,
          label: zh ? `第 ${index + 1} 天` : `Day ${index + 1}`,
          values: { completed: value },
        }))}
        series={[{ id: 'completed', label: zh ? '累计完成' : 'Completed so far' }]}
        unit={zh ? '项' : undefined}
        formatValue={zh ? undefined : (n) => `${n} ${n === 1 ? 'task' : 'tasks'}`}
        locale={zh ? 'zh-CN' : 'en-US'}
        messages={
          zh
            ? {
                empty: '暂无数据',
                noValue: '无数据',
                table: '数据表',
                point: '日期',
                rangeStart: '起始',
                rangeEnd: '结束',
              }
            : {}
        }
      />
    </Surface>
  );
}
