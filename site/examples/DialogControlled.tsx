import { useRef, useState } from 'react';
import { Button, Dialog } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const openerRef = useRef<HTMLButtonElement>(null);
  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 12 }}>
      <Button ref={openerRef} onClick={() => setOpen(true)}>
        {zh ? '查看偏好' : 'Review preferences'}
      </Button>
      <span role="status">
        {confirmed ? (zh ? '已确认' : 'Confirmed') : zh ? '尚未确认' : 'Not confirmed'}
      </span>
      <Dialog
        title={zh ? '确认偏好' : 'Confirm preferences'}
        open={open}
        onOpenChange={setOpen}
        returnFocusRef={openerRef}
        dismissOnOutsidePress={false}
        closeLabel={zh ? '关闭对话框' : 'Close dialog'}
      >
        <p>{zh ? '确认后才应用当前偏好。' : 'Your preferences are applied only after confirmation.'}</p>
        <Button
          onClick={() => {
            setConfirmed(true);
            setOpen(false);
          }}
        >
          {zh ? '确认' : 'Confirm'}
        </Button>
      </Dialog>
    </div>
  );
}
