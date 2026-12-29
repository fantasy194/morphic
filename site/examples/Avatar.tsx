import { Avatar, Dialog } from '@fantasy194/morphic';

// The illustration is local example data; applications supply their own image.
const artwork = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="#e6dcff"/><circle cx="60" cy="60" r="36" fill="#7655d7"/><path d="M34 67Q48 36 62 62T91 53" fill="none" stroke="white" stroke-width="8" stroke-linecap="round"/></svg>',
)}`;

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const name = zh ? '云丘工作室' : 'Cloud Hill Studio';
  return (
    <div className="mp:grid mp:gap-4 mp:max-w-full">
      <Avatar
        name={name}
        src={artwork}
        label={name}
        secondary={zh ? '视觉设计' : 'Visual design'}
        trailing={<span className="mp:text-muted-foreground mp:text-caption">{zh ? '团队' : 'Team'}</span>}
      />
      <Avatar name={zh ? '林' : 'Lena'} label={zh ? '林' : 'Lena'} secondary={zh ? '没有图片' : 'No image'} />
      <Dialog
        trigger={zh ? '预览图像' : 'Preview image'}
        title={zh ? '图像预览' : 'Image preview'}
        closeLabel={zh ? '关闭预览' : 'Close preview'}
      >
        <img
          src={artwork}
          alt={name}
          width="160"
          height="160"
          className="mp:max-w-full"
          style={{ borderRadius: '22%' }}
        />
      </Dialog>
    </div>
  );
}
