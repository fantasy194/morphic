import { useState } from 'react';
import {
  Button,
  Icon,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
  RollingNumber,
  Select,
  Surface,
  Switch,
  TextTransition,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

export default function Playlist({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [draft, setDraft] = useState<string>();
  const title = draft ?? (zh ? '午夜电台' : 'Midnight radio');
  const [audience, setAudience] = useState('friends');
  const [collaborate, setCollaborate] = useState(true);
  const [bookmarked, setBookmarked] = useState(false);
  const audiences = [
    { value: 'private', label: zh ? '仅自己' : 'Only me', icon: <Icon name="eye-off" size={17} /> },
    { value: 'friends', label: zh ? '好友可见' : 'Friends', icon: <Icon name="headphones" size={17} /> },
    {
      value: 'link',
      label: zh ? '持有链接的人' : 'Anyone with the link',
      icon: <Icon name="link" size={17} />,
    },
  ];
  const canShare = audience !== 'private';
  return (
    <div className="mp:grid mp:w-full mp:max-w-96 mp:min-w-0 mp:gap-5">
      <div className="mp:flex mp:items-center mp:gap-4">
        <Surface bordered={false} tone="transparent" radius={18} className="mp:shrink-0 mp:overflow-hidden">
          <svg
            width="76"
            height="76"
            viewBox="0 0 76 76"
            aria-hidden="true"
            className="mp:block mp:bg-motion mp:text-motion-foreground"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <path
                key={i}
                d={`M -8 ${22 + i * 4} C 22 ${50 + i * 2} 44 ${-15 + i * 5} 83 ${21 + i * 4}`}
                stroke="currentColor"
                fill="none"
                strokeWidth="1.35"
              />
            ))}
          </svg>
        </Surface>
        <div className="mp:grid mp:min-w-0 mp:gap-1.5">
          <strong className="mp:truncate mp:text-xl mp:font-heading">
            {title.trim() || (zh ? '未命名歌单' : 'Untitled playlist')}
          </strong>
          <div className="mp:text-label mp:text-muted-foreground" aria-live="polite">
            <TextTransition>
              {canShare && collaborate
                ? zh
                  ? '协作歌单'
                  : 'Collaborative playlist'
                : zh
                  ? '个人歌单'
                  : 'Personal playlist'}
            </TextTransition>
          </div>
        </div>
      </div>
      <InputGroup>
        <InputGroupInput
          label={zh ? '歌单名称' : 'Playlist name'}
          maxLength={24}
          value={title}
          onValueChange={setDraft}
          clearable
          clearLabel={zh ? '清空歌单名称' : 'Clear playlist name'}
        />
        <InputGroupAddon>
          <Icon name="pencil" size={16} />
        </InputGroupAddon>
        <InputGroupAddon align="inline-end">
          <InputGroupText>
            <RollingNumber value={title.length} /> / 24
          </InputGroupText>
        </InputGroupAddon>
      </InputGroup>
      <Select
        label={zh ? '可见范围' : 'Visibility'}
        items={audiences}
        value={audience}
        onValueChange={(next) => {
          setAudience(next);
          if (next === 'private') setCollaborate(false);
        }}
      />
      <div className="mp:flex mp:flex-wrap mp:items-center mp:justify-between mp:gap-3">
        <Switch
          label={zh ? '允许协作' : 'Allow edits'}
          checked={canShare && collaborate}
          disabled={!canShare}
          onCheckedChange={setCollaborate}
        />
        <Button
          aria-pressed={bookmarked}
          variant={bookmarked ? 'secondary' : 'primary'}
          onClick={() => setBookmarked(!bookmarked)}
        >
          <Icon name={bookmarked ? 'check' : 'bookmark'} size={16} />
          {zh ? '收藏歌单' : 'Bookmark playlist'}
        </Button>
      </div>
      <p className="mp:m-0 mp:text-caption mp:text-muted-foreground">
        {zh
          ? '仅在此处预览，歌单和协作设置不会对外分享。'
          : 'Preview only. Your playlist and editing permissions stay local to this example.'}
      </p>
    </div>
  );
}
