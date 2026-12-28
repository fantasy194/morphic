import { useState } from 'react';
import { Icon, Menu, TextTransition } from '@fantasy194/morphic';

const actions = [
  { value: 'Note', zh: '笔记', icon: 'file-text' },
  { value: 'Image', zh: '图片', icon: 'image' },
  { value: 'Link', zh: '链接', icon: 'link' },
] as const;

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [selected, setSelected] = useState('');
  const selectedLabel = selected
    ? zh
      ? (actions.find((item) => item.value === selected)?.zh ?? selected)
      : selected
    : zh
      ? '添加项目'
      : 'Add an item';
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 14 }}>
      <Menu
        label={zh ? '快捷操作' : 'Quick actions'}
        onSelect={setSelected}
        items={actions.map(({ value, zh: chinese, icon }) => ({
          value,
          label: zh ? chinese : value,
          icon: <Icon name={icon} size={20} strokeWidth={1.8} />,
        }))}
      />
      <output>
        <TextTransition>{selectedLabel}</TextTransition>
      </output>
    </div>
  );
}
