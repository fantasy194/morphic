import { useState } from 'react';
import { ContentTransition, GooeyTabs, Input, ScrollArea } from '@fantasy194/morphic';

const views = ['notes', 'activity'];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [view, setView] = useState(views[0]);
  return (
    <ContentTransition viewKey={view} order={views.indexOf(view)} style={{ width: '100%', maxWidth: 400 }}>
      <GooeyTabs
        label={zh ? '工作视图' : 'Work views'}
        value={view}
        onValueChange={setView}
        keepMounted
        items={[
          {
            value: 'notes',
            label: zh ? '笔记' : 'Notes',
            content: (
              <ScrollArea
                label={zh ? '笔记内容' : 'Notes content'}
                style={{ height: 190, border: '1px solid var(--mp-line)' }}
              >
                <div style={{ padding: 14, display: 'grid', gap: 14 }}>
                  <Input
                    label={zh ? '草稿' : 'Draft'}
                    defaultValue={zh ? '保留这份草稿' : 'Keep this draft'}
                  />
                  <p style={{ margin: 0, color: 'var(--mp-muted)', lineHeight: 1.5, fontSize: 14 }}>
                    {zh ? '切换视图，再返回检查草稿。' : 'Switch views, then return to the draft.'}
                  </p>
                </div>
              </ScrollArea>
            ),
          },
          {
            value: 'activity',
            label: zh ? '动态' : 'Activity',
            content: (
              <ScrollArea
                label={zh ? '动态内容' : 'Activity content'}
                style={{ height: 190, border: '1px solid var(--mp-line)' }}
              >
                <div style={{ padding: 14, color: 'var(--mp-text)', fontSize: 14, lineHeight: 1.6 }}>
                  <strong>{zh ? '最近更新' : 'Recent updates'}</strong>
                  <p>{zh ? '一份新笔记已加入列表。' : 'A new note was added to the list.'}</p>
                  <p>{zh ? '视图保持各自的滚动位置。' : 'Each view keeps its own scroll position.'}</p>
                  <p>{zh ? '切换只反映已经接受的选择。' : 'The cue follows the accepted selection.'}</p>
                </div>
              </ScrollArea>
            ),
          },
        ]}
      />
    </ContentTransition>
  );
}
