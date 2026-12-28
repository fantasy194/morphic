import { useState } from 'react';
import { Select } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [value, setValue] = useState('');
  return (
    <Select
      label={zh ? '工作地点' : 'Work location'}
      placeholder={zh ? '选择或输入地点' : 'Choose or add a location'}
      items={[
        { value: 'studio', label: zh ? '工作室' : 'Studio' },
        { value: 'home', label: zh ? '家中' : 'Home' },
        { value: 'library', label: zh ? '图书馆' : 'Library' },
      ]}
      value={value}
      onValueChange={setValue}
      searchable
      clearable
      allowCustomValue
      messages={
        zh
          ? {
              search: '搜索或输入新地点',
              clear: '清除选择',
              empty: '没有匹配项',
              create: (text) => `添加“${text}”`,
            }
          : undefined
      }
    />
  );
}
