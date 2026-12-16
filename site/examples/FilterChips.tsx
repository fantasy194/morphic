import { useState } from 'react';
import { FilterChips, RollingNumber } from '@fantasy194/morphic';

const filters = [
  { value: 'outdoor', en: 'Outdoor', zh: '户外' },
  { value: 'coffee', en: 'Coffee', zh: '咖啡' },
  { value: 'quiet', en: 'Quiet', zh: '安静' },
  { value: 'wifi', en: 'Wi-Fi', zh: '无线网络' },
  { value: 'late', en: 'Open late', zh: '营业至深夜' },
];

const samplePlaces = [
  { en: 'Little Fern', zh: '小蕨咖啡', tags: ['outdoor', 'coffee', 'quiet'] },
  { en: 'Common Ground', zh: '共享空间', tags: ['outdoor', 'coffee', 'wifi', 'late'] },
  { en: 'Morrow House', zh: '明日小屋', tags: ['outdoor', 'coffee', 'wifi'] },
  { en: 'Window Seat', zh: '窗边座位', tags: ['coffee', 'quiet', 'wifi'] },
  { en: 'Still Garden', zh: '静谧花园', tags: ['outdoor', 'quiet'] },
  { en: 'Night Owl', zh: '夜猫子', tags: ['coffee', 'wifi', 'late'] },
  { en: 'The Reading Room', zh: '阅读室', tags: ['quiet', 'wifi'] },
  { en: 'Evening Market', zh: '晚间市集', tags: ['outdoor', 'late'] },
];

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const [selected, setSelected] = useState<string[]>(['outdoor', 'coffee']);
  const zh = locale.startsWith('zh');
  const matches = samplePlaces.filter((place) => selected.every((filter) => place.tags.includes(filter)));
  return (
    <div style={{ width: 'min(100%, 405px)', display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <strong>{zh ? '寻找地点' : 'Find a place'}</strong>
        <output aria-live="polite" style={{ color: 'var(--mp-muted)', whiteSpace: 'nowrap', fontSize: 13 }}>
          <RollingNumber value={matches.length} />{' '}
          {zh ? '个结果' : matches.length === 1 ? 'match' : 'matches'}
        </output>
      </div>
      <FilterChips
        label={zh ? '地点筛选' : 'Place filters'}
        items={filters.map((filter) => ({ value: filter.value, label: zh ? filter.zh : filter.en }))}
        value={selected}
        onValueChange={setSelected}
      />
      <div style={{ borderTop: '1px solid var(--mp-line)', paddingTop: 12, fontSize: 13 }}>
        <span style={{ color: 'var(--mp-muted)' }}>{zh ? '示例地点' : 'Sample places'}</span>
        {matches.length > 0 ? (
          <ul style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.8 }}>
            {matches.slice(0, 2).map((place) => (
              <li key={place.en}>{zh ? place.zh : place.en}</li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: '8px 0 0' }}>
            {zh ? '没有符合所有条件的地点。' : 'No places match every filter.'}
          </p>
        )}
      </div>
    </div>
  );
}
