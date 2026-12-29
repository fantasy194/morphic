import { useState } from 'react';
import { Button, MorphicProvider, Select, Surface, Switch } from '@fantasy194/morphic';

// A shadcn app normally supplies these roles in its own stylesheet.
const host = {
  '--background': 'light-dark(#faf4f5, #24191e)',
  '--foreground': 'light-dark(#331d27, #fff1f5)',
  '--primary': 'light-dark(#8d3156, #ffabc7)',
  '--primary-foreground': 'light-dark(#ffffff, #391524)',
  '--secondary': 'light-dark(#f0dfe5, #462b36)',
  '--accent': 'light-dark(#f2d5e0, #5c2940)',
  '--popover': 'light-dark(#fffafb, #38232c)',
  '--border': 'light-dark(#dfc5d0, #785162)',
  '--muted-foreground': 'light-dark(#715160, #ddbdcb)',
  '--input': 'light-dark(#ddc5d0, #795563)',
  '--ring': 'var(--primary)',
};

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [follow, setFollow] = useState(true);
  const [dark, setDark] = useState(false);
  return (
    <MorphicProvider
      style={host}
      mode={dark ? 'dark' : 'light'}
      palette={follow ? 'shadcn' : 'teal'}
      className="mp:w-full mp:max-w-96"
    >
      <Surface radius={22} className="mp:grid mp:gap-5 mp:bg-background mp:p-5">
        <Switch
          label={zh ? '沿用宿主配色' : 'Use host colors'}
          checked={follow}
          onCheckedChange={setFollow}
        />
        <Select
          label={zh ? '播放方式' : 'Playback mode'}
          defaultValue="order"
          items={[
            { value: 'order', label: zh ? '顺序播放' : 'In order' },
            { value: 'shuffle', label: zh ? '随机播放' : 'Shuffle' },
            { value: 'repeat', label: zh ? '单曲循环' : 'Repeat one' },
          ]}
        />
        <Button onClick={() => setDark(!dark)}>
          {dark ? (zh ? '切换到浅色' : 'Use light mode') : zh ? '切换到深色' : 'Use dark mode'}
        </Button>
      </Surface>
    </MorphicProvider>
  );
}
