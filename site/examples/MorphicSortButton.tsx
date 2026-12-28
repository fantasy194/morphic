import { useState } from 'react';
import { Button, Dialog, ErrorState, getRowActivationProps, MorphicSortButton } from '@fantasy194/morphic';

type Item = { id: string; label: string; labelZh: string; count: number };
type Sort = { column: 'label' | 'count'; direction: 'asc' | 'desc' } | null;
const items: Item[] = [
  { id: 'notes', label: 'Notes', labelZh: '笔记', count: 4 },
  { id: 'drafts', label: 'Drafts', labelZh: '草稿', count: 2 },
  { id: 'sketches', label: 'Sketches', labelZh: '草图', count: 8 },
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [sort, setSort] = useState<Sort>(null);
  const [refuse, setRefuse] = useState(false);
  const [requests, setRequests] = useState(0);
  const [activated, setActivated] = useState('');
  const [activations, setActivations] = useState(0);
  const [dialogRequests, setDialogRequests] = useState(0);
  const ordered = [...items];
  if (sort) {
    const sign = sort.direction === 'asc' ? 1 : -1;
    ordered.sort(
      (a, b) =>
        sign *
        (sort.column === 'count'
          ? a.count - b.count
          : (zh ? a.labelZh : a.label).localeCompare(zh ? b.labelZh : b.label, zh ? 'zh' : 'en')),
    );
  }
  const sortBy = (column: 'label' | 'count') => {
    setRequests((count) => count + 1);
    if (refuse) return;
    setSort((current) =>
      current?.column !== column
        ? { column, direction: 'asc' }
        : current.direction === 'asc'
          ? { column, direction: 'desc' }
          : null,
    );
  };
  const direction = (column: 'label' | 'count') => (sort?.column === column ? sort.direction : undefined);
  const ariaSort = (column: 'label' | 'count') =>
    direction(column) === 'asc' ? 'ascending' : direction(column) === 'desc' ? 'descending' : undefined;
  return (
    <div style={{ display: 'grid', gap: 12, width: '100%', maxWidth: 480, color: 'var(--mp-text)' }}>
      <Button
        size="compact"
        variant={refuse ? 'primary' : 'secondary'}
        aria-pressed={refuse}
        onClick={() => setRefuse((value) => !value)}
        style={{ justifySelf: 'start' }}
      >
        {zh ? '拒绝排序更改' : 'Refuse sort changes'}
      </Button>
      <table
        aria-label={zh ? '收藏' : 'Collections'}
        style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'start' }}
      >
        <thead>
          <tr>
            <th
              scope="col"
              aria-sort={ariaSort('label')}
              style={{ textAlign: 'start', borderBottom: '1px solid var(--mp-line)' }}
            >
              <MorphicSortButton direction={direction('label')} onClick={() => sortBy('label')}>
                {zh ? '名称' : 'Name'}
              </MorphicSortButton>
            </th>
            <th
              scope="col"
              aria-sort={ariaSort('count')}
              style={{ textAlign: 'start', borderBottom: '1px solid var(--mp-line)' }}
            >
              <MorphicSortButton direction={direction('count')} onClick={() => sortBy('count')}>
                {zh ? '数量' : 'Count'}
              </MorphicSortButton>
            </th>
            <th scope="col" style={{ textAlign: 'start', borderBottom: '1px solid var(--mp-line)' }}>
              {zh ? '预览' : 'Preview'}
            </th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((item) => (
            <tr
              key={item.id}
              {...getRowActivationProps(
                () => {
                  setActivated(zh ? item.labelZh : item.label);
                  setActivations((count) => count + 1);
                },
                { language: zh ? 'zh' : 'en' },
              )}
              style={{ cursor: 'pointer' }}
            >
              <td style={{ padding: '10px 4px', borderBottom: '1px solid var(--mp-line)' }}>
                {zh ? item.labelZh : item.label}
              </td>
              <td style={{ padding: '10px 4px', borderBottom: '1px solid var(--mp-line)' }}>{item.count}</td>
              <td style={{ padding: '10px 4px', borderBottom: '1px solid var(--mp-line)' }}>
                <Dialog
                  title={zh ? '收藏预览' : 'Collection preview'}
                  trigger={zh ? '查看' : 'Inspect'}
                  triggerLabel={zh ? `查看${item.labelZh}` : `Inspect ${item.label}`}
                  closeLabel={zh ? '关闭对话框' : 'Close dialog'}
                >
                  <ErrorState
                    size="compact"
                    language={zh ? 'zh' : 'en'}
                    title={zh ? '预览暂不可用' : 'Preview unavailable'}
                    message={zh ? '此处模拟一个弹窗中的错误。' : 'This is a simulated error in a dialog.'}
                    onRetry={() => setDialogRequests((count) => count + 1)}
                  />
                </Dialog>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <output aria-label={zh ? '排序请求' : 'Sort requests'}>{requests}</output>
      <output aria-label={zh ? '行操作' : 'Row activations'} aria-live="polite">
        {activated ? `${activated} (${activations})` : zh ? '尚未操作行' : 'No row activated'}
      </output>
      <output aria-label={zh ? '弹窗重试次数' : 'Dialog retry requests'}>{dialogRequests}</output>
    </div>
  );
}
