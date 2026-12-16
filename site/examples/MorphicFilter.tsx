import { useRef, useState } from 'react';
import { Button, FilterChips } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const choices = [
    { value: 'team', label: zh ? '团队 · 设计' : 'Team · Design' },
    { value: 'status', label: zh ? '状态 · 进行中' : 'Status · In progress' },
    { value: 'priority', label: zh ? '优先级 · 高' : 'Priority · High' },
  ];
  const [ids, setIds] = useState(['team', 'status']);
  const addRef = useRef<HTMLButtonElement>(null);
  const next = choices.find((item) => !ids.includes(item.value));
  return (
    <div style={{ display: 'grid', justifyItems: 'start', gap: 16 }}>
      <FilterChips
        label={zh ? '已选条件' : 'Active filters'}
        variant="applied"
        items={choices}
        value={ids}
        onValueChange={setIds}
        removeLabel={(item) => (zh ? '移除 ' : 'Remove ') + String(item.label)}
        emptyFocusRef={addRef}
      />
      <Button
        ref={addRef}
        variant="secondary"
        disabled={!next}
        onClick={() => next && setIds([...ids, next.value])}
      >
        {next ? (zh ? '添加 ' : 'Add ') + next.label : zh ? '已添加全部条件' : 'All filters applied'}
      </Button>
    </div>
  );
}
