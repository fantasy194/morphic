import { useState } from 'react';
import { Button, Navigation } from '@fantasy194/morphic';

function Icon({ kind }: { kind: 'home' | 'activity' | 'settings' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === 'home' ? (
        <>
          <path d="M3 11 12 4l9 7" />
          <path d="M5 10v10h14V10M10 20v-6h4v6" />
        </>
      ) : kind === 'activity' ? (
        <path d="M3 12h4l3-6 4 12 3-6h4" />
      ) : (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4" />
        </>
      )}
    </svg>
  );
}

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [compact, setCompact] = useState(false);
  const [value, setValue] = useState('overview');
  const items = [
    { value: 'overview', label: zh ? '概览' : 'Overview', icon: <Icon kind="home" />, href: '#overview' },
    { value: 'activity', label: zh ? '动态' : 'Activity', icon: <Icon kind="activity" />, href: '#activity' },
    { value: 'settings', label: zh ? '设置' : 'Settings', icon: <Icon kind="settings" />, href: '#settings' },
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
        {compact ? (zh ? '展开导航' : 'Expand navigation') : zh ? '收起导航' : 'Collapse navigation'}
      </Button>
    </div>
  );
}
