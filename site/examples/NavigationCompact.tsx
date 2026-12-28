import { useState } from 'react';
import { Button, Icon, Navigation, TextTransition } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [compact, setCompact] = useState(false);
  const [value, setValue] = useState('overview');
  const items = [
    {
      value: 'overview',
      label: zh ? '概览' : 'Overview',
      icon: <Icon name="house" size={18} />,
      href: '#overview',
    },
    {
      value: 'activity',
      label: zh ? '动态' : 'Activity',
      icon: <Icon name="activity" size={18} />,
      href: '#activity',
    },
    {
      value: 'settings',
      label: zh ? '设置' : 'Settings',
      icon: <Icon name="settings" size={18} />,
      href: '#settings',
    },
  ];
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 18, width: '100%' }}>
      <Navigation
        label={zh ? '工作区' : 'Workspace'}
        orientation="vertical"
        compact={compact}
        items={items}
        value={value}
        onNavigate={(next, event) => {
          event.preventDefault();
          setValue(next);
        }}
      />
      <Button variant="secondary" onClick={() => setCompact(!compact)} style={{ marginTop: 8 }}>
        <TextTransition>
          {compact ? (zh ? '展开导航' : 'Expand navigation') : zh ? '收起导航' : 'Collapse navigation'}
        </TextTransition>
      </Button>
    </div>
  );
}
