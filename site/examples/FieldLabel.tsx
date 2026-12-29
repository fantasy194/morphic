import { useId } from 'react';
import { Checkbox, FieldLabel, Input } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const nameId = useId();
  const groupId = useId();
  return (
    <div className="mp:grid mp:gap-4 mp:w-full mp:max-w-105">
      <div className="mp:grid mp:gap-2">
        <FieldLabel htmlFor={nameId} required requiredIndicator={zh ? '必填' : 'Required'}>
          {zh ? '项目名称' : 'Project name'}
        </FieldLabel>
        <Input id={nameId} name="project" required />
      </div>
      <div className="mp:grid mp:gap-2">
        <FieldLabel id={groupId}>{zh ? '项目功能' : 'Project features'}</FieldLabel>
        <div role="group" aria-labelledby={groupId} className="mp:flex mp:flex-wrap mp:gap-4">
          <Checkbox label={zh ? '搜索' : 'Search'} name="features" value="search" defaultChecked />
          <Checkbox label={zh ? '笔记' : 'Notes'} name="features" value="notes" />
        </div>
      </div>
    </div>
  );
}
