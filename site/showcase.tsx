import { useContext, useState } from 'react';
import { Icon, CodeBlock, Link, RadioGroup } from '@fantasy194/morphic';
import { language, useText } from './commons';
import Mixes from './recipes/Mixes';
import source from './recipes/Mixes.tsx?raw';
import styles from './recipes/mixes.css?raw';

export default function Showcase() {
  const t = useText();
  const zh = useContext(language);
  const [file, setFile] = useState('tsx');
  return (
    <article className="showcase">
      <header className="page-heading">
        <div>
          <h1>{t('Playlist explorer', '切换歌单')}</h1>
          <p>
            {t(
              'Switch playlists to follow the cover as it moves. The playlists, tracks and play counts are sample data.',
              '切换歌单，观察封面、数字和曲目的变化。歌单、曲目及播放量均为示例数据。',
            )}
          </p>
        </div>
        <Link variant="plain" href="#/showcase/studio" endIcon={<Icon name="arrow-right" size={16} />}>
          {t('Component studio', '组件工作台')}
        </Link>
      </header>
      <Mixes zh={zh} />
      <div className="source-bar">
        <RadioGroup
          segmented
          label={t('Source files', '源文件')}
          value={file}
          onValueChange={setFile}
          items={[
            { value: 'tsx', label: 'Mixes.tsx' },
            { value: 'css', label: 'mixes.css' },
          ]}
        />
        <Link
          variant="plain"
          href="./docs/composition.md"
          target="_blank"
          rel="noreferrer"
          endIcon={<Icon name="arrow-up-right" size={15} />}
        >
          Markdown
        </Link>
      </div>
      <CodeBlock
        language={zh ? 'zh' : 'en'}
        code={(file === 'tsx' ? source : styles).trimEnd()}
        label={file.toUpperCase()}
      />
    </article>
  );
}
