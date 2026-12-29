import { useState } from 'react';
import { ScrollEdges, Surface } from '@fantasy194/morphic';

const rows = [
  ['Plan', '规划'],
  ['Sketch', '草图'],
  ['Review', '评审'],
  ['Build', '实现'],
  ['Test', '测试'],
  ['Share', '分享'],
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);
  const [header, setHeader] = useState<HTMLTableSectionElement | null>(null);
  return (
    <Surface radius={12} style={{ position: 'relative', width: '100%', maxWidth: 380, padding: 8 }}>
      <div
        ref={setViewport}
        role="region"
        aria-label={zh ? '已有表格滚动区' : 'Existing table viewport'}
        tabIndex={0}
        className="mp:h-47.5 mp:overflow-auto"
      >
        <table className="mp:w-full mp:border-spacing-0 mp:text-foreground mp:text-body mp:text-start">
          <thead ref={setHeader} className="mp:sticky mp:top-0 mp:z-1 mp:bg-card">
            <tr>
              <th scope="col" className="mp:pt-2.5 mp:pr-3 mp:pb-2.5 mp:pl-3 mp:text-start">
                {zh ? '阶段' : 'Stage'}
              </th>
              <th scope="col" className="mp:pt-2.5 mp:pr-3 mp:pb-2.5 mp:pl-3 mp:text-end">
                {zh ? '序号' : 'Order'}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([en, cn], index) => (
              <tr key={en}>
                <td className="mp:pt-2.5 mp:pr-3 mp:pb-2.5 mp:pl-3">{zh ? cn : en}</td>
                <td className="mp:pt-2.5 mp:pr-3 mp:pb-2.5 mp:pl-3 mp:text-end">{index + 1}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ScrollEdges viewport={viewport} stickyHeader={header} />
    </Surface>
  );
}
