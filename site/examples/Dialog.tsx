import { useState } from 'react';
import { Button, Dialog, Input } from '@fantasy194/morphic';

export default function Example() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('Daydream');
  const [draft, setDraft] = useState(name);
  return (
    <Dialog
      title="Rename playlist"
      trigger={name}
      open={open}
      onOpenChange={(next) => {
        setDraft(name);
        setOpen(next);
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.trim()) {
            setName(draft.trim());
            setOpen(false);
          }
        }}
        style={{ display: 'grid', gap: 16 }}
      >
        <Input
          label="Playlist name"
          value={draft}
          required
          maxLength={32}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" disabled={!draft.trim()}>
          Apply
        </Button>
      </form>
    </Dialog>
  );
}
