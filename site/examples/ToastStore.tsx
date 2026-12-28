import { useRef, useState } from 'react';
import { Button, createToastStore, ToastViewport, useToastItems, type ToastStore } from '@fantasy194/morphic';

// Plain application code can publish to the same store outside a component.
function announceAdded(store: ToastStore, undo: () => void, zh: boolean) {
  store.push({
    title: zh ? '已加入本地列表' : 'Added to the local list',
    description: zh ? '此操作只修改当前示例中的列表。' : 'This change affects only the example list.',
    tone: 'success',
    action: { label: zh ? '撤销' : 'Undo', onClick: undo, dismissOnAction: true },
  });
}

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [store] = useState(() => createToastStore({ limit: 3, duration: 6000 }));
  const items = useToastItems(store);
  const [entries, setEntries] = useState<number[]>([]);
  const next = useRef(0);
  const add = () => {
    const id = ++next.current;
    setEntries((current) => [...current, id]);
    announceAdded(store, () => setEntries((current) => current.filter((entry) => entry !== id)), zh);
  };
  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 12, color: 'var(--mp-text)' }}>
      <p style={{ margin: 0 }}>
        {zh ? `本地列表：${entries.length} 项` : `Local list: ${entries.length} items`}
      </p>
      <Button onClick={add}>{zh ? '添加一项' : 'Add an item'}</Button>
      <ToastViewport
        items={items}
        onDismiss={store.dismiss}
        label={zh ? '通知' : 'Notifications'}
        dismissLabel={zh ? '关闭通知' : 'Dismiss notification'}
      />
    </div>
  );
}
