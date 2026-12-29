import { useState } from 'react';
import {
  Button,
  CopyButton,
  Icon,
  Input,
  ScrollArea,
  Tooltip,
  iconNames,
  type IconName,
} from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<IconName>('circle-check');
  const search = query.trim().toLowerCase().replace(/\s+/g, '-');
  const matches = iconNames.filter((name) => name.includes(search));
  const tabStop = matches.includes(selected) ? selected : matches[0];
  const markup = `<Icon name="${selected}" size={18} />`;

  return (
    <div style={{ display: 'grid', width: '100%', gap: 16, minWidth: 0 }}>
      <Input
        type="search"
        label={zh ? '按英文名查找图标' : 'Search icons by name'}
        hideLabel
        placeholder={zh ? '按英文名查找图标' : 'Search icons by name'}
        value={query}
        onValueChange={setQuery}
        clearable
        clearLabel={zh ? '清空搜索' : 'Clear search'}
      />
      {matches.length > 0 && (
        <ScrollArea
          label={zh ? '图标列表' : 'Icon list'}
          style={{ maxHeight: 236 }}
          viewportProps={{ tabIndex: -1, style: { scrollbarWidth: 'thin' } }}
        >
          <div
            role="radiogroup"
            aria-label={zh ? '选择图标' : 'Choose an icon'}
            onKeyDown={(event) => {
              if (!matches.length || event.altKey || event.ctrlKey || event.metaKey) return;
              const buttons = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>('[role=radio]'),
              );
              const index = buttons.indexOf(event.target as HTMLButtonElement);
              if (index < 0) return;
              const columns = buttons.filter((button) => button.offsetTop === buttons[0].offsetTop).length;
              const offsets: Record<string, number> = {
                ArrowLeft: -1,
                ArrowRight: 1,
                ArrowUp: -columns,
                ArrowDown: columns,
                Home: -index,
                End: matches.length - 1 - index,
              };
              if (!(event.key in offsets)) return;
              event.preventDefault();
              const next = (index + offsets[event.key] + matches.length) % matches.length;
              setSelected(matches[next]);
              buttons[next].focus();
            }}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))',
              gap: 4,
              justifyItems: 'center',
            }}
          >
            {matches.map((name) => (
              <Tooltip key={name} content={name}>
                <Button
                  iconLabel={name}
                  role="radio"
                  aria-checked={selected === name}
                  tabIndex={name === tabStop ? 0 : -1}
                  variant={selected === name ? 'secondary' : 'ghost'}
                  onClick={() => setSelected(name)}
                >
                  <Icon name={name} size={20} />
                </Button>
              </Tooltip>
            ))}
          </div>
        </ScrollArea>
      )}
      {!matches.length && <p role="status">{zh ? '没有匹配的图标。' : 'No matching icons.'}</p>}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexWrap: 'wrap',
          borderTop: '1px solid var(--mp-line)',
          paddingTop: 12,
        }}
      >
        <Icon name={selected} size={24} />
        <code
          style={{
            fontFamily: 'var(--mp-code-font, monospace)',
            fontSize: 13,
            flex: '1 1 200px',
            overflowWrap: 'anywhere',
          }}
        >
          {markup}
        </code>
        <CopyButton text={markup} language={zh ? 'zh' : 'en'} />
      </div>
    </div>
  );
}
