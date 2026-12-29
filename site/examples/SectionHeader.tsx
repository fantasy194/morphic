import { useState } from 'react';
import { Button, Icon, RollingNumber, SectionHeader, Surface } from '@fantasy194/morphic';

const initialNotes = [
  { id: 1, en: 'Plan the next steps', zh: '规划下一步' },
  { id: 2, en: 'Capture meeting ideas', zh: '记录会议想法' },
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [notes, setNotes] = useState(initialNotes);
  return (
    <Surface
      as="section"
      aria-label={zh ? '笔记列表' : 'Notes list'}
      className="mp:w-full mp:max-w-120 mp:p-4"
    >
      <SectionHeader
        title={zh ? '笔记' : 'Notes'}
        description={
          <span aria-live="polite" aria-atomic="true">
            {zh && '共 '}
            <RollingNumber value={notes.length} locale={locale} />
            {zh ? ' 条笔记' : notes.length === 1 ? ' note' : ' notes'}
          </span>
        }
        actions={
          <Button
            size="compact"
            onClick={() =>
              setNotes((current) => {
                const id = current.length + 1;
                return [{ id, en: `Untitled note ${id}`, zh: `未命名笔记 ${id}` }, ...current];
              })
            }
          >
            {zh ? '新增笔记' : 'Add note'}
          </Button>
        }
      />
      <ul className="mp:m-0 mp:mt-3 mp:list-none mp:border-t mp:border-border mp:p-0">
        {notes.map((note) => (
          <li
            key={note.id}
            className="mp:flex mp:items-center mp:gap-2.5 mp:border-b mp:border-border mp:py-3 mp:text-body"
          >
            <Icon name="file-text" size={16} className="mp:flex-none mp:text-muted-foreground" />
            <span>{zh ? note.zh : note.en}</span>
          </li>
        ))}
      </ul>
    </Surface>
  );
}
