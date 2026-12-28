import { useState } from 'react';
import { ScrollEdges } from '@fantasy194/morphic';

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
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: 380,
        border: '1px solid var(--mp-line)',
        padding: 8,
        boxSizing: 'border-box',
      }}
    >
      <div
        ref={setViewport}
        role="region"
        aria-label={zh ? '已有表格滚动区' : 'Existing table viewport'}
        tabIndex={0}
        style={{ height: 190, overflow: 'auto' }}
      >
        <table
          style={{
            width: '100%',
            borderSpacing: 0,
            color: 'var(--mp-text)',
            fontSize: 14,
            textAlign: 'start',
          }}
        >
          <thead
            ref={setHeader}
            style={{ position: 'sticky', top: 0, zIndex: 1, background: 'var(--mp-panel)' }}
          >
            <tr>
              <th scope="col" style={{ padding: '10px 12px', textAlign: 'start' }}>
                {zh ? '阶段' : 'Stage'}
              </th>
              <th scope="col" style={{ padding: '10px 12px', textAlign: 'end' }}>
                {zh ? '序号' : 'Order'}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([en, cn], index) => (
              <tr key={en}>
                <td style={{ padding: '10px 12px' }}>{zh ? cn : en}</td>
                <td style={{ padding: '10px 12px', textAlign: 'end' }}>{index + 1}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ScrollEdges viewport={viewport} stickyHeader={header} />
    </div>
  );
}
