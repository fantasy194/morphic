import { useState } from 'react';
import { Button, Link, SectionHeader } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [drafts, setDrafts] = useState(1);
  return (
    <SectionHeader
      headingLevel={1}
      title={zh ? '创意工作区' : 'Creative workspace'}
      description={zh ? '整理想法，准备下一次讨论。' : 'Gather ideas for the next conversation.'}
      navigation={
        <nav aria-label={zh ? '工作区导航' : 'Workspace navigation'}>
          <Link href="#/components">{zh ? '所有组件' : 'All components'}</Link>
        </nav>
      }
      context={<span aria-live="polite">{zh ? `${drafts} 个草稿` : `${drafts} drafts`}</span>}
      actions={
        <>
          <Button size="compact" variant="secondary" onClick={() => setDrafts(0)}>
            {zh ? '清空草稿' : 'Clear drafts'}
          </Button>
          <Button size="compact" onClick={() => setDrafts((value) => value + 1)}>
            {zh ? '新增草稿' : 'Add draft'}
          </Button>
        </>
      }
    />
  );
}
