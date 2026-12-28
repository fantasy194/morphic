import { useRef, useState } from 'react';
import { Button, ToastViewport, type ToastItem } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [items, setItems] = useState<ToastItem[]>([]);
  const [saved, setSaved] = useState(0);
  const nextId = useRef(0);
  const add = () => {
    const id = String(++nextId.current);
    setSaved((value) => value + 1);
    setItems((value) => [
      ...value,
      {
        id,
        title: zh ? '已加入本地列表' : 'Added to the local list',
        description: zh ? '这是当前示例中的本地状态。' : 'This change belongs to the example.',
        tone: 'success',
        duration: 6000,
        action: {
          label: zh ? '撤销' : 'Undo',
          onClick: () => setSaved((count) => Math.max(0, count - 1)),
          dismissOnAction: true,
        },
      },
    ]);
  };
  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 12, color: 'var(--mp-text)' }}>
      <p style={{ margin: 0 }}>{zh ? `本地列表：${saved} 项` : `Local list: ${saved} items`}</p>
      <Button onClick={add}>{zh ? '添加一项' : 'Add an item'}</Button>
      <ToastViewport
        items={items}
        label={zh ? '通知' : 'Notifications'}
        dismissLabel={zh ? '关闭通知' : 'Dismiss notification'}
        onDismiss={(id) => setItems((value) => value.filter((item) => item.id !== id))}
      />
    </div>
  );
}
