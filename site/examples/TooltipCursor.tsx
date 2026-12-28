import { Button, Tooltip } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale === 'zh';
  return (
    <Tooltip
      followCursor
      content={
        zh
          ? '提示随指针移动，键盘聚焦时贴近按钮。'
          : 'The hint follows the pointer and anchors to the button on focus.'
      }
    >
      <Button variant="secondary" style={{ width: 220, height: 72 }}>
        {zh ? '移动指针或聚焦' : 'Move pointer or focus'}
      </Button>
    </Tooltip>
  );
}
