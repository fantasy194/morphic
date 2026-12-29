import { useEffect, useRef, useState } from 'react';
import { Button, Icon, RollingNumber, SectionHeader, Surface } from '@fantasy194/morphic';

const initialDrafts = [{ id: 1, en: 'Outline the next project', zh: '勾勒下一个项目' }];
type Draft = (typeof initialDrafts)[number];
type Notice = { type: 'cleared' | 'restored'; count: number };

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [workspace, setWorkspace] = useState<{
    drafts: Draft[];
    cleared: Draft[];
    notice: Notice | null;
    clearVersion: number;
  }>({ drafts: initialDrafts, cleared: [], notice: null, clearVersion: 0 });
  const { drafts, cleared, notice, clearVersion } = workspace;
  const nextId = useRef(2);
  const undoButton = useRef<HTMLButtonElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const focusAfter = useRef<'undo' | 'add' | null>(null);

  useEffect(() => {
    if (focusAfter.current === 'undo') undoButton.current?.focus();
    if (focusAfter.current === 'add') addButton.current?.focus();
    focusAfter.current = null;
  }, [workspace]);

  const message = notice
    ? zh
      ? notice.type === 'cleared'
        ? `已清空 ${notice.count} 个草稿，可以撤销。`
        : `已恢复 ${notice.count} 个草稿。`
      : notice.type === 'cleared'
        ? `Cleared ${notice.count} ${notice.count === 1 ? 'draft' : 'drafts'}. Undo available.`
        : `Restored ${notice.count} ${notice.count === 1 ? 'draft' : 'drafts'}.`
    : '';
  return (
    <Surface
      as="section"
      aria-label={zh ? '创意工作区' : 'Creative workspace'}
      className="mp:w-full mp:max-w-150 mp:p-4"
    >
      <SectionHeader
        title={zh ? '创意工作区' : 'Creative workspace'}
        description={zh ? '整理想法，准备下一次讨论。' : 'Gather ideas for the next conversation.'}
        context={
          <span aria-live="polite" aria-atomic="true">
            <RollingNumber key={clearVersion} value={drafts.length} locale={locale} />
            {zh ? ' 个草稿' : drafts.length === 1 ? ' draft' : ' drafts'}
          </span>
        }
        actions={
          <>
            <Button
              size="compact"
              variant="destructive"
              disabled={!drafts.length}
              onClick={() => {
                focusAfter.current = 'undo';
                setWorkspace((current) => {
                  if (!current.drafts.length) return current;
                  const removed = [...current.drafts, ...current.cleared];
                  return {
                    drafts: [],
                    cleared: removed,
                    notice: { type: 'cleared', count: removed.length },
                    clearVersion: current.clearVersion + 1,
                  };
                });
              }}
            >
              {zh ? '清空草稿' : 'Clear drafts'}
            </Button>
            <Button
              ref={addButton}
              size="compact"
              onClick={() => {
                const id = nextId.current++;
                setWorkspace((current) => ({
                  ...current,
                  drafts: [{ id, en: `Untitled draft ${id}`, zh: `未命名草稿 ${id}` }, ...current.drafts],
                  notice: current.cleared.length ? current.notice : null,
                }));
              }}
            >
              {zh ? '新增草稿' : 'Add draft'}
            </Button>
          </>
        }
      />
      <span role="status" className="mp:sr-only">
        {message}
      </span>
      {cleared.length > 0 && (
        <div className="mp:mt-3 mp:flex mp:flex-wrap mp:items-center mp:gap-2 mp:text-label">
          <span aria-hidden="true" className="mp:text-muted-foreground">
            {zh
              ? `已清空 ${cleared.length} 个草稿。`
              : `Cleared ${cleared.length} ${cleared.length === 1 ? 'draft' : 'drafts'}.`}
          </span>
          <Button
            ref={undoButton}
            size="compact"
            variant="ghost"
            data-mp-feedback="off"
            onClick={() => {
              focusAfter.current = 'add';
              setWorkspace((current) => {
                if (!current.cleared.length) return current;
                return {
                  drafts: [...current.drafts, ...current.cleared],
                  cleared: [],
                  notice: { type: 'restored', count: current.cleared.length },
                  clearVersion: current.clearVersion,
                };
              });
            }}
          >
            {zh ? '撤销清空' : 'Undo clear'}
          </Button>
        </div>
      )}
      {drafts.length ? (
        <ul className="mp:m-0 mp:mt-3 mp:list-none mp:border-t mp:border-border mp:p-0">
          {drafts.map((draft) => (
            <li
              key={draft.id}
              className="mp:flex mp:items-center mp:gap-2.5 mp:border-b mp:border-border mp:py-3 mp:text-body"
            >
              <Icon name="file-text" size={16} className="mp:flex-none mp:text-muted-foreground" />
              <span>{zh ? draft.zh : draft.en}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mp:mt-3 mp:mb-0 mp:text-muted-foreground mp:text-body">
          {zh ? '还没有草稿。' : 'No drafts yet.'}
        </p>
      )}
    </Surface>
  );
}
