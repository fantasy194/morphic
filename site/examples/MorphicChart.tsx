import { MorphicChart } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const labels = zh
    ? ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const completed = [5, 8, 6, 8, 11, 9, 13];
  const planned = [7, 7, 8, 8, 10, 10, 12];
  return (
    <div style={{ width: 'min(100%, 580px)' }}>
      <MorphicChart
        label={zh ? '项目任务趋势' : 'Project task trend'}
        points={labels.map((label, index) => ({
          id: `day-${index}`,
          label,
          values: { completed: completed[index], planned: planned[index] },
        }))}
        series={[
          { id: 'completed', label: zh ? '已完成' : 'Completed' },
          { id: 'planned', label: zh ? '计划' : 'Planned' },
        ]}
        unit={zh ? '项' : 'tasks'}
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
    </div>
  );
}
