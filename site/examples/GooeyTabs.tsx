import { GooeyTabs } from '@fantasy194/morphic';

export default function Example() {
  return (
    <GooeyTabs
      label="Library"
      items={[
        { value: 'all', label: 'All', content: '24 tracks' },
        { value: 'liked', label: 'Liked', content: '8 favorites' },
        { value: 'recent', label: 'Recent', content: '5 recently played' },
      ]}
    />
  );
}
