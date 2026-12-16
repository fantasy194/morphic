import { useState } from 'react';
import { Input } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  const [name, setName] = useState('');
  return (
    <Input
      label={zh ? '收藏夹名称' : 'Collection name'}
      name="collection"
      value={name}
      onChange={(event) => setName(event.target.value)}
      placeholder={zh ? '晚间歌单' : 'Evening mix'}
      hint={zh ? '最多 24 个字符' : 'Up to 24 characters'}
      error={name.length > 24 ? (zh ? '请缩短名称。' : 'Try a shorter name.') : undefined}
    />
  );
}
