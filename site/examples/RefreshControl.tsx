import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Button,
  Icon,
  RefreshControl,
  RollingNumber,
  SectionHeader,
  TextTransition,
  usePageActivity,
} from '@fantasy194/morphic';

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
      className="mp:w-full mp:text-foreground"
      style={{ fontFamily: 'var(--mp-font, system-ui, sans-serif)' }}
    >
      <SectionHeader
        title={zh ? '团队任务' : 'Team tasks'}
        description={
          <span aria-live="polite" aria-atomic="true">
            <RollingNumber value={tasks.length} locale={locale} />
            {zh
              ? ' 项任务 · 共同推进'
              : ` ${tasks.length === 1 ? 'task' : 'tasks'} · Moving forward together`}
          </span>
        }
        style={{ paddingBottom: 14, borderBottom: 'var(--mp-stroke-width, 1px) solid var(--mp-line)' }}
        actions={
          <>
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
          </>
        }
      />
      <ul className="mp:list-none mp:p-0 mp:m-0" aria-busy={pending}>
        {tasks.map((task) => (
          <li
            key={task.id}
            className="mp:flex mp:items-center mp:gap-2.5 mp:pt-3 mp:pr-0 mp:pb-3 mp:pl-0 mp:border-b mp:border-b-border mp:text-body"
          >
            <Icon name="file-text" size={16} style={{ flex: 'none', color: 'var(--mp-muted)' }} />
            <span>{zh ? task.zh : task.en}</span>
          </li>
        ))}
      </ul>
      <div className="mp:flex mp:flex-wrap mp:gap-2 mp:items-center mp:mt-3.5">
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
      <p className="mp:mt-2.5 mp:mr-0 mp:mb-0 mp:ml-0 mp:text-muted-foreground mp:text-caption">
        {zh
          ? '请求与自动刷新由此示例在本地模拟。'
          : 'Requests and automatic refresh are simulated locally by this example.'}
      </p>
    </section>
  );
}
