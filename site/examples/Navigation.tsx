import { useState } from 'react';
import { Navigation } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [view, setView] = useState('overview');
  const [section, setSection] = useState('active');
  const views = zh
    ? [
        { value: 'overview', label: '概览', href: '#overview' },
        { value: 'activity', label: '动态', href: '#activity' },
        { value: 'settings', label: '设置', href: '#settings' },
      ]
    : [
        { value: 'overview', label: 'Overview', href: '#overview' },
        { value: 'activity', label: 'Activity', href: '#activity' },
        { value: 'settings', label: 'Settings', href: '#settings' },
      ];
  const sections = zh
    ? [
        { value: 'active', label: '进行中', href: '#active' },
        { value: 'completed', label: '已完成', href: '#completed' },
      ]
    : [
        { value: 'active', label: 'Active', href: '#active' },
        { value: 'completed', label: 'Completed', href: '#completed' },
      ];
  return (
    <div className="mp:w-full mp:max-w-92.5">
      <Navigation
        label={zh ? '项目导航' : 'Project navigation'}
        items={views}
        value={view}
        onNavigate={(next, event) => {
          event.preventDefault();
          setView(next);
        }}
      />
      <div
        className="mp:grid mp:gap-5 mp:mt-5.5"
        style={{ gridTemplateColumns: 'minmax(110px, 0.45fr) 1fr' }}
      >
        <Navigation
          label={zh ? '任务状态' : 'Task status'}
          orientation="vertical"
          items={sections}
          value={section}
          onNavigate={(next, event) => {
            event.preventDefault();
            setSection(next);
          }}
        />
        <p className="mp:text-muted-foreground mp:text-body mp:leading-normal">
          {zh ? '切换位置，观察选中形状移动。' : 'Choose a destination to move the indicator.'}
        </p>
      </div>
    </div>
  );
}
