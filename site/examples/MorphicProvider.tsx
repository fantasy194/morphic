import { useState } from 'react';
import { Input, MorphicProvider, Select, Surface, Switch } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [dark, setDark] = useState(false);
  const [compact, setCompact] = useState(false);
  return (
    <MorphicProvider
      palette="cyan"
      mode={dark ? 'dark' : 'light'}
      density={compact ? 'compact' : 'default'}
      motion={{ superellipse: 3.5 }}
      className="mp:w-full mp:max-w-96"
    >
      <Surface radius={22} className="mp:grid mp:gap-5 mp:bg-background mp:p-5">
        <div className="mp:flex mp:flex-wrap mp:justify-between mp:gap-3">
          <Switch size="compact" checked={dark} onCheckedChange={setDark} label={zh ? '深色' : 'Dark'} />
          <Switch
            size="compact"
            checked={compact}
            onCheckedChange={setCompact}
            label={zh ? '紧凑' : 'Compact'}
          />
        </div>
        <Input
          label={zh ? '歌单名称' : 'Playlist name'}
          defaultValue={zh ? '午夜电台' : 'Midnight radio'}
          clearable
          clearLabel={zh ? '清空歌单名称' : 'Clear input'}
        />
        <Select
          label={zh ? '播放设备' : 'Audio output'}
          defaultValue="studio"
          items={[
            { value: 'studio', label: zh ? '音箱' : 'Studio speakers' },
            { value: 'headphones', label: zh ? '耳机' : 'Headphones' },
          ]}
        />
      </Surface>
    </MorphicProvider>
  );
}
