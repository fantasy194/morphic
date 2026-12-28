import { GooeyTabs, Icon } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  return (
    <GooeyTabs
      label={zh ? '内容视图' : 'Content views'}
      orientation="vertical"
      activateOnFocus={false}
      items={[
        {
          value: 'summary',
          label: zh ? '摘要' : 'Summary',
          icon: <Icon name="file-text" />,
          content: zh ? '查看内容摘要。' : 'Review the summary.',
        },
        {
          value: 'history',
          label: zh ? '历史' : 'History',
          icon: <Icon name="clock-3" />,
          content: zh ? '查看最近的更新。' : 'Review recent updates.',
        },
        {
          value: 'settings',
          label: zh ? '设置' : 'Settings',
          icon: <Icon name="settings" />,
          content: zh ? '管理显示方式。' : 'Manage the display.',
        },
      ]}
    />
  );
}
