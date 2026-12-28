import { useCallback, useEffect, useState } from 'react';
import {
  ActivityProvider,
  Button,
  RefreshControl,
  TextTransition,
  usePageActivity,
} from '@fantasy194/morphic';

function ActivityPanel({ zh }: { zh: boolean }) {
  const active = usePageActivity();
  const [checks, setChecks] = useState(0);
  const [lastSuccessAt, setLastSuccessAt] = useState<number | null>(null);
  const check = useCallback(() => setChecks((value) => value + 1), []);

  // This local timer stands in for host-owned work; the library does not poll.
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(check, 2000);
    return () => clearInterval(timer);
  }, [active, check]);

  return (
    <section
      aria-label={zh ? '活动面板' : 'Activity panel'}
      style={{ padding: 16, border: '1px solid var(--mp-line)', borderRadius: 12 }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div>
          <strong>{zh ? '任务面板' : 'Task panel'}</strong>
          <p role="status" style={{ margin: '5px 0 0', color: 'var(--mp-muted)', fontSize: 13 }}>
            <TextTransition>
              {active
                ? zh
                  ? '工作区运行中'
                  : 'Workspace work is active'
                : zh
                  ? '工作区已暂停'
                  : 'Workspace work is paused'}
            </TextTransition>
          </p>
        </div>
        <RefreshControl
          onRefresh={() => {
            check();
            setLastSuccessAt(Date.now());
          }}
          lastSuccessAt={lastSuccessAt}
          language={zh ? 'zh' : 'en'}
        />
      </div>
      <p style={{ margin: '14px 0 0', fontSize: 13 }}>
        {zh ? `本地模拟检查：${checks}` : `Simulated checks: ${checks}`}
      </p>
    </section>
  );
}

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [workspaceActive, setWorkspaceActive] = useState(true);
  const [panelActive, setPanelActive] = useState(true);
  return (
    <div
      style={{
        display: 'grid',
        gap: 12,
        width: '100%',
        color: 'var(--mp-text)',
        fontFamily: 'var(--mp-font, system-ui, sans-serif)',
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <Button variant="secondary" size="compact" onClick={() => setWorkspaceActive((value) => !value)}>
          <TextTransition>
            {workspaceActive
              ? zh
                ? '将工作区放到后台'
                : 'Background workspace'
              : zh
                ? '返回工作区'
                : 'Return to workspace'}
          </TextTransition>
        </Button>
        <Button variant="secondary" size="compact" onClick={() => setPanelActive((value) => !value)}>
          <TextTransition>
            {panelActive ? (zh ? '暂停面板' : 'Deactivate panel') : zh ? '启用面板' : 'Activate panel'}
          </TextTransition>
        </Button>
      </div>
      <ActivityProvider active={workspaceActive}>
        <ActivityProvider active={panelActive}>
          <ActivityPanel zh={zh} />
        </ActivityProvider>
      </ActivityProvider>
      <p style={{ margin: 0, color: 'var(--mp-muted)', fontSize: 12, lineHeight: 1.5 }}>
        {zh
          ? '工作区、面板和浏览器标签均处于活动状态时，本地计时才运行；宿主决定如何暂停和恢复工作。'
          : 'The local timer runs while the workspace, panel and browser tab are active. The host decides how work pauses and resumes.'}
      </p>
    </div>
  );
}
