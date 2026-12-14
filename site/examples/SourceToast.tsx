import { useState } from 'react';
import { Button, SourceToast } from '@fantasy194/morphic';

export default function Example() {
  const [reminders, setReminders] = useState(0);
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display: 'grid', justifyItems: 'end', gap: 12, width: '100%', maxWidth: 360 }}>
      <SourceToast
        title={reminders ? 'Reminder added' : 'Sample notification'}
        description={
          reminders
            ? `${reminders} reminder${reminders === 1 ? '' : 's'} in this session`
            : 'An example message'
        }
        open={open}
        onOpenChange={setOpen}
        duration={5000}
        notificationKey={reminders}
      />
      <Button
        variant="secondary"
        onClick={() => {
          setReminders((count) => count + 1);
          setOpen(true);
        }}
      >
        Add reminder
      </Button>
    </div>
  );
}
