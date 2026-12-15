import { useState } from 'react';
import { Button, MorphicFilter } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const choices = [
    { id: 'team', label: zh ? '团队 · 设计' : 'Team · Design' },
    { id: 'status', label: zh ? '状态 · 进行中' : 'Status · In progress' },
    { id: 'priority', label: zh ? '优先级 · 高' : 'Priority · High' },
  ];
  const [ids, setIds] = useState(['team', 'status']);
  const next = choices.find((item) => !ids.includes(item.id));
  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 16 }}>
      <MorphicFilter
        label={zh ? '已选条件' : 'Active filters'}
        items={choices.filter((item) => ids.includes(item.id))}
        onRemove={(id) => setIds(ids.filter((value) => value !== id))}
        removeLabel={(item) => (zh ? '移除 ' : 'Remove ') + item.label}
      />
      <Button variant="secondary" disabled={!next} onClick={() => next && setIds([...ids, next.id])}>
        {next ? (zh ? '添加 ' : 'Add ') + next.label : zh ? '已添加全部条件' : 'All filters applied'}
      </Button>
    </div>
  );
}
