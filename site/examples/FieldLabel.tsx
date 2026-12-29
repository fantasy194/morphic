import { useId } from 'react';
import { Checkbox, FieldLabel, Input } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const nameId = useId();
  const groupId = useId();
  return (
    <div style={{ display: 'grid', gap: 16, width: 'min(100%, 420px)' }}>
      <div style={{ display: 'grid', gap: 8 }}>
        <FieldLabel htmlFor={nameId} required requiredIndicator={zh ? '必填' : 'Required'}>
          {zh ? '项目名称' : 'Project name'}
        </FieldLabel>
        <Input id={nameId} name="project" required />
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        <FieldLabel id={groupId}>{zh ? '项目功能' : 'Project features'}</FieldLabel>
        <div role="group" aria-labelledby={groupId} style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <Checkbox label={zh ? '搜索' : 'Search'} name="features" value="search" defaultChecked />
          <Checkbox label={zh ? '笔记' : 'Notes'} name="features" value="notes" />
        </div>
      </div>
    </div>
  );
}
