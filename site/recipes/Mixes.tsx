import { useState } from 'react';
import { Button, Surface, RollingNumber, SharedElement, SharedLayout, Stagger } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';
import './mixes.css';

const mixes = [
  {
    id: 'tide',
    title: 'Spring Tide',
    genre: 'Ambient',
    plays: 42816,
    tracks: [
      ['Soft Landing', '3:15'],
      ['Paper Boats', '4:08'],
      ['Ripple', '2:41'],
      ['Blue Hour', '5:22'],
    ],
  },
  {
    id: 'sun',
    title: 'Solar Radio',
    genre: 'House',
    plays: 183604,
    tracks: [
      ['Eastbound', '3:45'],
      ['Long Shadows', '3:56'],
      ['August Air', '4:20'],
      ['Tangerine', '3:52'],
      ['After Sun', '2:42'],
    ],
  },
  {
    id: 'echo',
    title: 'Echo Park',
    genre: 'Jazz',
    plays: 90732,
    tracks: [
      ['Fern', '3:34'],
      ['Side Street', '3:15'],
      ['Palm Reader', '6:21'],
      ['Second Nature', '4:17'],
    ],
  },
];

function Cover({ id }: { id: string }) {
  return (
    <SharedElement layoutId={id} aria-hidden className="mix-cover">
      <svg viewBox="0 0 100 100">
        {id === 'tide' && (
          <>
            <rect width="100" height="100" fill="#b8a4ff" />
            <circle cx="68" cy="32" r="21" fill="#fff2b1" />
            {Array.from({ length: 9 }, (_, i) => (
              <path
                key={i}
                d="M-5 31 C33 0 56 85 105 40"
                transform={`translate(0 ${i * 8})`}
                fill="none"
                stroke="#4622b8"
                strokeWidth="5"
              />
            ))}
          </>
        )}
        {id === 'sun' && (
          <>
            <rect width="100" height="100" fill="#ffbd44" />
            {Array.from({ length: 24 }, (_, i) => (
              <path key={i} d="M50 50 45 -24H55Z" fill="#fb5626" transform={`rotate(${i * 15} 50 50)`} />
            ))}
            <circle cx="50" cy="50" r="27" fill="#fff3c8" />
            <circle cx="50" cy="50" r="8" fill="#3d1c4e" />
          </>
        )}
        {id === 'echo' && (
          <>
            <rect width="100" height="100" fill="#103d36" />
            {[0, 90, 180, 270].map((angle) => (
              <path
                key={angle}
                transform={`rotate(${angle} 50 50)`}
                d="M50 50C19 49 9 35 9 9C34 9 50 21 50 50Z"
                fill="#75eac2"
              />
            ))}
            <circle cx="50" cy="50" r="11" fill="#f5ff92" />
          </>
        )}
      </svg>
    </SharedElement>
  );
}

export default function Mixes({ zh = false }: { zh?: boolean }) {
  const [current, setCurrent] = useState(mixes[0]);
  return (
    <SharedLayout>
      <Surface
        radius={24}
        className="mixes mp:relative mp:isolate mp:grid mp:text-foreground mp:overflow-clip"
      >
        <div
          className="mix-options mp:min-w-0 mp:flex mp:flex-col mp:bg-secondary mp:gap-2"
          role="group"
          aria-label={zh ? '选择歌单' : 'Choose a mix'}
        >
          {mixes.map((mix) => {
            const active = mix.id === current.id;
            return (
              <Button key={mix.id} variant="ghost" aria-pressed={active} onClick={() => setCurrent(mix)}>
                <span className="mix-thumb mp:grid mp:place-items-center mp:shrink-0">
                  {active ? <span className="mix-disc" aria-hidden /> : <Cover id={mix.id} />}
                </span>
                <span>
                  {mix.title}
                  <small>{mix.genre}</small>
                </span>
              </Button>
            );
          })}
        </div>
        <div className="mix-detail mp:min-w-0">
          <div className="mix-header mp:grid mp:items-center mp:mb-6.5">
            <Cover key={current.id} id={current.id} />
            <div aria-live="polite" aria-atomic="true">
              <h2>{current.title}</h2>
              <div className="mix-meta mp:flex mp:items-baseline mp:flex-wrap mp:gap-y-0.75 mp:gap-x-4">
                <small>{current.genre}</small>
                <span className="mix-count mp:whitespace-nowrap">
                  <RollingNumber value={current.plays} stagger={30} locale={zh ? 'zh-CN' : 'en-US'} />
                  {zh ? ' 次播放' : ' plays'}
                </span>
              </div>
            </div>
          </div>
          <Stagger
            key={current.id}
            interval={58}
            distance={14}
            role="list"
            aria-label={zh ? '曲目' : 'Tracks'}
          >
            {current.tracks.map(([title, time], index) => (
              <div
                key={title}
                className="mix-track mp:grid mp:items-center mp:min-h-12 mp:border-t mp:border-t-border"
                role="listitem"
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                {title}
                <span>{time}</span>
              </div>
            ))}
          </Stagger>
        </div>
      </Surface>
    </SharedLayout>
  );
}
