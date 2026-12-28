import { useState } from 'react';
import { Button, MorphicPagination } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(5);
  const [disabled, setDisabled] = useState(false);
  const [refuse, setRefuse] = useState(false);
  const [requests, setRequests] = useState(0);
  const total = 37;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12, justifyItems: 'start' }}>
      <Button
        size="compact"
        variant={disabled ? 'primary' : 'secondary'}
        aria-pressed={disabled}
        onClick={() => setDisabled((value) => !value)}
      >
        {zh ? '禁用分页' : 'Disable pagination'}
      </Button>
      <Button
        size="compact"
        variant={refuse ? 'primary' : 'secondary'}
        aria-pressed={refuse}
        onClick={() => setRefuse((value) => !value)}
      >
        {zh ? '拒绝更改' : 'Refuse changes'}
      </Button>
      <output aria-live="polite">
        {(page - 1) * size + 1}–{Math.min(page * size, total)} / {total}
      </output>
      <span>
        {zh ? '更改请求 ' : 'Change requests '}
        <output aria-label={zh ? '更改请求' : 'Change requests'}>{requests}</output>
      </span>
      <MorphicPagination
        page={page}
        pageCount={Math.ceil(total / size)}
        onPageChange={(next) => {
          setRequests((value) => value + 1);
          if (!refuse) setPage(next);
        }}
        pageSize={size}
        pageSizes={[5, 10, 20]}
        onPageSizeChange={(next) => {
          setRequests((value) => value + 1);
          if (!refuse) {
            setSize(next);
            setPage(1);
          }
        }}
        language={zh ? 'zh' : 'en'}
        disabled={disabled}
      />
    </div>
  );
}
