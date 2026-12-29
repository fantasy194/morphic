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
  Switch,
  TextTransition,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

export default function Playlist({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [title, setTitle] = useState(zh ? '午夜电台' : 'Midnight radio');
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
        <svg
          width="76"
          height="76"
          viewBox="0 0 76 76"
          aria-hidden="true"
          className="mp:shrink-0 mp:rounded-2xl mp:bg-motion mp:text-motion-foreground"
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
          onValueChange={setTitle}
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
        onValueChange={setAudience}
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
          <TextTransition>
            {bookmarked ? (zh ? '已收藏' : 'Saved') : zh ? '收藏歌单' : 'Save playlist'}
          </TextTransition>
        </Button>
      </div>
    </div>
  );
}
