import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, RefreshControl, TextTransition, usePageActivity } from '@fantasy194/morphic';

type Task = { id: number; en: string; zh: string };
const initialTasks: Task[] = [
  { id: 1, en: 'Prepare the project brief', zh: '准备项目说明' },
  { id: 2, en: 'Review the first draft', zh: '评审初稿' },
  { id: 3, en: 'Share the next steps', zh: '分享后续安排' },
];

/** The timer and the simulated result belong to this example, not the control. */
export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [tasks, setTasks] = useState(initialTasks);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [lastSuccessAt, setLastSuccessAt] = useState<number | null>(null);
  const [nextRefreshAt, setNextRefreshAt] = useState<number | null>(() => Date.now() + 20000);
  const [paused, setPaused] = useState(false);
  const active = usePageActivity();
  const [failNext, setFailNext] = useState(false);
  const failRef = useRef(false);
  const pendingRef = useRef(false);
  const requestTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const refresh = useCallback(() => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    const shouldFail = failRef.current;
    failRef.current = false;
    setFailNext(false);
    setPending(true);
    setFailed(false);
    setNextRefreshAt(null);
    requestTimer.current = setTimeout(() => {
      if (shouldFail) setFailed(true);
      else setLastSuccessAt(Date.now());
      pendingRef.current = false;
      setPending(false);
      setNextRefreshAt(Date.now() + (shouldFail ? 10000 : 20000));
    }, 1100);
  }, []);

  useEffect(() => () => clearTimeout(requestTimer.current), []);
  useEffect(() => {
    if (!active || paused || pending || nextRefreshAt === null) return;
    const timer = setTimeout(refresh, Math.max(0, nextRefreshAt - Date.now()));
    return () => clearTimeout(timer);
  }, [active, paused, pending, nextRefreshAt, refresh]);

  return (
    <section
      aria-label={zh ? '任务工作区' : 'Tasks workspace'}
      style={{ width: '100%', color: 'var(--mp-text)', fontFamily: 'var(--mp-font, system-ui, sans-serif)' }}
    >
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          paddingBottom: 14,
          borderBottom: '1px solid var(--mp-line)',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>{zh ? '团队任务' : 'Team tasks'}</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--mp-muted)', fontSize: 13 }}>
            {zh ? `${tasks.length} 项任务 · 共同推进` : `${tasks.length} tasks · Moving forward together`}
          </p>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            flexWrap: 'wrap',
            gap: 8,
            minWidth: 0,
          }}
        >
          <RefreshControl
            onRefresh={refresh}
            pending={pending}
            error={failed ? (zh ? '模拟请求未完成' : 'The simulated request did not complete') : null}
            lastSuccessAt={lastSuccessAt}
            nextRefreshAt={nextRefreshAt}
            paused={paused}
            active={active}
            language={zh ? 'zh' : 'en'}
          />
          <Button
            size="compact"
            onClick={() =>
              setTasks((current) => [
                ...current,
                {
                  id: Math.max(0, ...current.map((task) => task.id)) + 1,
                  en: 'Untitled task',
                  zh: '未命名任务',
                },
              ])
            }
          >
            {zh ? '新建任务' : 'New task'}
          </Button>
        </div>
      </header>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }} aria-busy={pending}>
        {tasks.map((task) => (
          <li
            key={task.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 0',
              borderBottom: '1px solid var(--mp-line)',
              fontSize: 14,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 8,
                height: 8,
                flex: 'none',
                borderRadius: '50%',
                background: 'var(--mp-accent)',
              }}
            />
            <span>{zh ? task.zh : task.en}</span>
          </li>
        ))}
      </ul>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 14 }}>
        <Button
          variant="secondary"
          size="compact"
          onClick={() => {
            if (paused) setNextRefreshAt(Date.now() + 20000);
            setPaused((value) => !value);
          }}
        >
          <TextTransition>
            {paused
              ? zh
                ? '开启自动刷新'
                : 'Resume auto refresh'
              : zh
                ? '暂停自动刷新'
                : 'Pause auto refresh'}
          </TextTransition>
        </Button>
        <Button
          variant="secondary"
          size="compact"
          onClick={() => {
            failRef.current = !failRef.current;
            setFailNext(failRef.current);
          }}
        >
          <TextTransition>
            {failNext
              ? zh
                ? '取消模拟失败'
                : 'Cancel simulated failure'
              : zh
                ? '模拟下次失败'
                : 'Simulate next failure'}
          </TextTransition>
        </Button>
      </div>
      <p style={{ margin: '10px 0 0', color: 'var(--mp-muted)', fontSize: 12 }}>
        {zh
          ? '请求与自动刷新由此示例在本地模拟。'
          : 'Requests and automatic refresh are simulated locally by this example.'}
      </p>
    </section>
  );
}
