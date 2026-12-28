import { useState } from 'react';
import { MorphicChart, type MorphicChartRange } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const labels = zh
    ? ['周一', '周二', '周三', '周四', '周五', '周六']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const created = [6, 3, 2, 0, 1, 4];
  const reopened = [2, 1, 1, 0, 0, 1];
  const completed = [-3, -2, -4, 0, -1, -1];
  const [range, setRange] = useState<MorphicChartRange>({ start: 'day-1', end: 'day-4' });
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  return (
    <div style={{ width: 'min(100%, 580px)' }}>
      <MorphicChart
        label={zh ? '每日待办任务变化' : 'Daily open-task change'}
        variant="bar"
        stacked
        points={labels.map((label, index) => ({
          id: `day-${index}`,
          label,
          values: { created: created[index], reopened: reopened[index], completed: completed[index] },
        }))}
        series={[
          { id: 'created', label: zh ? '新增' : 'Created' },
          { id: 'reopened', label: zh ? '重新打开' : 'Reopened' },
          { id: 'completed', label: zh ? '完成（移出待办）' : 'Completed (removed)' },
        ]}
        unit={zh ? '项' : undefined}
        formatValue={zh ? undefined : (n) => `${n} ${Math.abs(n) === 1 ? 'task' : 'tasks'}`}
        locale={zh ? 'zh-CN' : 'en-US'}
        selectableRange
        dragRange
        range={range}
        onRangeChange={setRange}
        selectedPointId={selectedPointId}
        onPointSelect={(point) => setSelectedPointId(point.id)}
        messages={
          zh
            ? {
                empty: '暂无数据',
                noValue: '无数据',
                table: '数据表',
                point: '日期',
                rangeStart: '起始',
                rangeEnd: '结束',
                selected: '已选择',
                noSelection: '尚未选择数据点',
                selectPoint: '选择数据点',
                selectHint: '点击或触摸数据点，也可使用方向键后按 Enter 或空格，或在数据表中选择一行。',
                dragRangeHint: '在图中横向拖动选择范围，也可使用滑块调整起止点。',
                rangePreview: '范围预览',
              }
            : {}
        }
      />
    </div>
  );
}
