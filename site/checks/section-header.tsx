import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, Link, SectionHeader } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

const params = new URLSearchParams(window.location.search);
const zh = params.has('zh');
const title = zh
  ? '这是一个需要在狭窄屏幕上完整显示的很长的本地化页面标题'
  : 'AnExceptionallyLongWorkspaceTitleThatMustWrapWithoutLosingAnyOfItsCharacters';
const label = zh
  ? '查看所有尚未完成并需要进一步讨论的草稿'
  : 'ReviewEveryDraftThatStillNeedsAConversationWithTheWholeTeam';

function Checks() {
  const [count, setCount] = useState(0);
  return (
    <div style={{ padding: 16 }}>
      <SectionHeader
        data-testid="header"
        headingLevel={1}
        title={title}
        description={
          zh
            ? '说明应当完整换行，且保持可读。'
            : 'The description remains readable and wraps with its container.'
        }
        navigation={
          <nav aria-label={zh ? '工作区导航' : 'Workspace navigation'}>
            {/* Include the workspace shortcut even on platforms that skip anchors on Tab. */}
            <Link href="#reference" tabIndex={0}>
              {zh ? '查看参考' : 'View reference'}
            </Link>
          </nav>
        }
        context={<span>{zh ? `当前 ${count} 项` : `${count} current items`}</span>}
        actions={
          <>
            <Button size="compact" variant="secondary" onClick={() => setCount(0)}>
              {zh ? '清除' : 'Clear'}
            </Button>
            <Button size="compact" onClick={() => setCount((value) => value + 1)}>
              {label}
            </Button>
          </>
        }
      />
      <span id="reference" />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
