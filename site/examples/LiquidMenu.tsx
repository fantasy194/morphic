import { useState } from 'react';
import { Menu } from '@fantasy194/morphic';

const actions = [
  { value: 'Note', zh: '笔记', path: 'M5 3h14v12l-6 6H5z M13 21v-6h6 M9 8h6 M9 11h3' },
  { value: 'Image', zh: '图片', path: 'M4 4h16v16H4z M4 16l5-5 4 4 2-2 5 5 M15 8h1' },
  { value: 'Link', zh: '链接', path: 'M9 15l6-6 M8 10l-3 3a4 4 0 0 0 6 6l3-3 M10 8l3-3a4 4 0 0 1 6 6l-3 3' },
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [selected, setSelected] = useState('');
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 14 }}>
      <Menu
        label={zh ? '快捷操作' : 'Quick actions'}
        onSelect={setSelected}
        items={actions.map(({ value, zh: chinese, path }) => ({
          value,
          label: zh ? chinese : value,
          icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
          ),
        }))}
      />
      <output>
        {selected
          ? zh
            ? actions.find((item) => item.value === selected)?.zh
            : selected
          : zh
            ? '添加项目'
            : 'Add an item'}
      </output>
    </div>
  );
}
