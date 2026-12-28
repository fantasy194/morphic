import { useId } from 'react';
import { FieldLabel } from '@fantasy194/morphic';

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
        <input
          id={nameId}
          name="project"
          required
          style={{
            boxSizing: 'border-box',
            width: '100%',
            minHeight: 44,
            padding: '0 12px',
            border: '1px solid var(--mp-line)',
            borderRadius: 10,
            background: 'var(--mp-surface)',
            color: 'var(--mp-text)',
            font: 'inherit',
          }}
        />
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        <FieldLabel id={groupId}>{zh ? '项目功能' : 'Project features'}</FieldLabel>
        <div role="group" aria-labelledby={groupId} style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <label>
            <input type="checkbox" defaultChecked /> {zh ? '搜索' : 'Search'}
          </label>
          <label>
            <input type="checkbox" /> {zh ? '笔记' : 'Notes'}
          </label>
        </div>
      </div>
    </div>
  );
}
