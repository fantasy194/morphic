import { useRef, useState } from 'react';
import { Button, Input, MorphingPopover } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [name, setName] = useState(zh ? '本周计划' : 'This week');
  const [draft, setDraft] = useState(name);
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const valid = !!draft.trim() && draft.trim().length <= 24;
  return (
    <div style={{ display: 'grid', width: 'min(100%, 300px)', overflowWrap: 'anywhere' }}>
      <MorphingPopover
        trigger={(zh ? '重命名 · ' : 'Rename · ') + name}
        title={zh ? '重命名视图' : 'Rename view'}
        closeLabel={zh ? '关闭' : 'Close'}
        width="trigger"
        minWidth={240}
        side="top"
        gap={8}
        initialFocusRef={field}
        open={open}
        onOpenChange={(next) => {
          if (next) setDraft(name);
          setOpen(next);
        }}
      >
        <form
          style={{ display: 'grid', gap: 12 }}
          onSubmit={(event) => {
            event.preventDefault();
            if (valid) {
              setName(draft.trim());
              setOpen(false);
            }
          }}
        >
          <Input
            ref={field}
            label={zh ? '视图名称' : 'View name'}
            value={draft}
            maxLength={24}
            onChange={(e) => setDraft(e.target.value)}
            required
            clearable
          />
          <div style={{ display: 'flex', justifyContent: 'end', gap: 8, flexWrap: 'wrap' }}>
            <Button size="compact" variant="ghost" onClick={() => setOpen(false)}>
              {zh ? '取消' : 'Cancel'}
            </Button>
            <Button size="compact" type="submit" disabled={!valid}>
              {zh ? '保存' : 'Save'}
            </Button>
          </div>
        </form>
      </MorphingPopover>
    </div>
  );
}
