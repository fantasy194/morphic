import { useState } from 'react';
import { FilterChips, RollingNumber } from '@fantasy194/morphic';

const filters = [
  { value: 'outdoor', label: 'Outdoor' },
  { value: 'coffee', label: 'Coffee' },
  { value: 'quiet', label: 'Quiet' },
  { value: 'wifi', label: 'Wi-Fi' },
  { value: 'late', label: 'Open late' },
];

const samplePlaces = [
  { name: 'Little Fern', tags: ['outdoor', 'coffee', 'quiet'] },
  { name: 'Common Ground', tags: ['outdoor', 'coffee', 'wifi', 'late'] },
  { name: 'Morrow House', tags: ['outdoor', 'coffee', 'wifi'] },
  { name: 'Window Seat', tags: ['coffee', 'quiet', 'wifi'] },
  { name: 'Still Garden', tags: ['outdoor', 'quiet'] },
  { name: 'Night Owl', tags: ['coffee', 'wifi', 'late'] },
  { name: 'The Reading Room', tags: ['quiet', 'wifi'] },
  { name: 'Evening Market', tags: ['outdoor', 'late'] },
];

export default function Example() {
  const [selected, setSelected] = useState<string[]>(['outdoor', 'coffee']);
  const matches = samplePlaces.filter((place) => selected.every((filter) => place.tags.includes(filter)));
  return (
    <div style={{ width: 'min(100%, 405px)', display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <strong>Find a place</strong>
        <output aria-live="polite" style={{ color: 'var(--mp-muted)', whiteSpace: 'nowrap', fontSize: 13 }}>
          <RollingNumber value={matches.length} /> {matches.length === 1 ? 'match' : 'matches'}
        </output>
      </div>
      <FilterChips label="Place filters" items={filters} value={selected} onValueChange={setSelected} />
      <div style={{ borderTop: '1px solid var(--mp-line)', paddingTop: 12, fontSize: 13 }}>
        <span style={{ color: 'var(--mp-muted)' }}>Sample places</span>
        {matches.length > 0 ? (
          <ul style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.8 }}>
            {matches.slice(0, 2).map((place) => (
              <li key={place.name}>{place.name}</li>
            ))}
          </ul>
        ) : (
          <p style={{ margin: '8px 0 0' }}>No places match every filter.</p>
        )}
      </div>
    </div>
  );
}
