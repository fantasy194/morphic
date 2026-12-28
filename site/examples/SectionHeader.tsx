import { useState } from 'react';
import { Button, SectionHeader } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [count, setCount] = useState(2);
  return (
    <SectionHeader
      title={zh ? '笔记' : 'Notes'}
      description={zh ? `共 ${count} 条笔记` : `${count} notes`}
      actions={
        <Button size="compact" onClick={() => setCount((value) => value + 1)}>
          {zh ? '新增笔记' : 'Add note'}
        </Button>
      }
    />
  );
}
