import { Button, Tooltip } from '@fantasy194/morphic';

function Artwork({ size }: { size: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="mp:block"
      style={{ borderRadius: 12 }}
    >
      <rect width="100" height="100" fill="#6f4ce3" />
      <circle cx="37" cy="44" r="22" fill="#d9ceff" />
      <circle cx="68" cy="56" r="22" fill="#b79dfd" />
      <path d="M8 84Q50 47 92 84V100H8Z" fill="#37206f" />
    </svg>
  );
}

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  return (
    <Tooltip
      content={
        <span className="mp:grid mp:gap-2">
          <Artwork size={128} />
          <span>{zh ? '紫色抽象画预览' : 'Purple abstract artwork preview'}</span>
        </span>
      }
    >
      <Button variant="secondary">
        <Artwork size={28} />
        {zh ? '查看画作' : 'Inspect artwork'}
      </Button>
    </Tooltip>
  );
}
