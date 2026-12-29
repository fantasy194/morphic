import { useRef, useState } from 'react';
import {
  Button,
  Icon,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  Switch,
} from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(zh ? '设计' : 'Design');
  const [compact, setCompact] = useState(true);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState(false);
  const [exact, setExact] = useState(false);
  const [requested, setRequested] = useState('');

  function request() {
    setRequested(query);
    input.current?.focus();
  }

  return (
    <form
      className="mp:grid mp:gap-4.5 mp:w-full mp:min-w-0"
      onSubmit={(event) => {
        event.preventDefault();
        request();
      }}
      onReset={() => setRequested('')}
    >
      <InputGroup density={compact ? 'compact' : 'default'}>
        <InputGroupInput
          ref={input}
          label={zh ? '搜索内容' : 'Search terms'}
          type="search"
          name="query"
          size={18}
          value={query}
          onValueChange={setQuery}
          clearable
          clearLabel={zh ? '清空搜索' : 'Clear search'}
          loading={loading}
          filters={
            filters
              ? {
                  label: zh ? '搜索筛选' : 'Search filters',
                  title: zh ? '筛选' : 'Filters',
                  closeLabel: zh ? '关闭筛选' : 'Close filters',
                  content: (
                    <Switch
                      size="compact"
                      label={zh ? '精确匹配' : 'Exact match'}
                      checked={exact}
                      onCheckedChange={setExact}
                    />
                  ),
                }
              : undefined
          }
        />
        <InputGroupAddon>
          <Icon name="search" size={16} aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupAddon align="inline-end">
          <InputGroupButton type="submit" iconLabel={zh ? '搜索' : 'Search'}>
            <Icon name="arrow-right" size={16} />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <InputGroup density={compact ? 'compact' : 'default'}>
        <InputGroupInput
          label={zh ? '示例地址' : 'Example address'}
          name="address"
          defaultValue="morphic"
          autoComplete="off"
        />
        <InputGroupAddon>
          <InputGroupText>https://</InputGroupText>
        </InputGroupAddon>
        <InputGroupAddon align="inline-end">
          <InputGroupText>.example</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
      <div className="mp:flex mp:flex-wrap mp:items-center mp:gap-y-2 mp:gap-x-4.5">
        <Switch
          size="compact"
          label={zh ? '紧凑布局' : 'Compact layout'}
          checked={compact}
          onCheckedChange={setCompact}
        />
        <Switch
          size="compact"
          label={zh ? '加载中' : 'Loading'}
          checked={loading}
          onCheckedChange={setLoading}
        />
        <Switch
          size="compact"
          label={zh ? '筛选面板' : 'Filter panel'}
          checked={filters}
          onCheckedChange={setFilters}
        />
        <Button size="compact" variant="secondary" type="reset">
          {zh ? '重置表单' : 'Reset form'}
        </Button>
      </div>
      <output aria-live="polite" className="mp:text-muted-foreground mp:text-label mp:wrap-anywhere">
        {requested ? (zh ? `已请求搜索：${requested}` : `Search requested: ${requested}`) : ''}
      </output>
    </form>
  );
}
