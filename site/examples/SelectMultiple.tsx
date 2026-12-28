import { useCallback, useState } from 'react';
import { Select } from '@fantasy194/morphic';

const topics = [
  { value: 'design', en: 'Design', zh: '设计' },
  { value: 'research', en: 'Research', zh: '研究' },
  { value: 'writing', en: 'Writing', zh: '写作' },
  { value: 'coding', en: 'Coding', zh: '编程' },
  { value: 'testing', en: 'Testing', zh: '测试' },
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [values, setValues] = useState<string[]>(['design']);
  const loadOptions = useCallback(
    async ({ query, cursor }: { query: string; cursor?: string | number | boolean; signal: AbortSignal }) => {
      const matching = topics
        .map((topic) => ({ value: topic.value, label: zh ? topic.zh : topic.en }))
        .filter((topic) => topic.label.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
      const start = typeof cursor === 'number' ? cursor : 0;
      await new Promise((resolve) => setTimeout(resolve, 150));
      return {
        items: matching.slice(start, start + 3),
        nextCursor: start + 3 < matching.length ? start + 3 : undefined,
      };
    },
    [zh],
  );
  return (
    <Select
      label={zh ? '感兴趣的话题' : 'Topics of interest'}
      placeholder={zh ? '选择话题' : 'Choose topics'}
      items={topics.map((topic) => ({ value: topic.value, label: zh ? topic.zh : topic.en }))}
      multiple
      value={values}
      onValueChange={setValues}
      selectionMode="apply"
      maxValues={3}
      clearable
      searchable
      loadOptions={loadOptions}
      loadKey={locale}
      messages={
        zh
          ? {
              search: '搜索话题',
              clear: '清除选择',
              empty: '没有匹配话题',
              loading: '正在加载…',
              loadMore: '加载更多',
              retry: '重试',
              pageError: '无法继续加载，请重试',
              apply: '应用',
              cancel: '取消',
              limit: (maximum) => `最多选择 ${maximum} 项`,
            }
          : undefined
      }
    />
  );
}
