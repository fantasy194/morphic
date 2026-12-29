import { useState } from 'react';
import { Button, ErrorState } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [recovered, setRecovered] = useState(false);
  const [externalRetry, setExternalRetry] = useState(false);
  const [resolveNext, setResolveNext] = useState(false);
  const [attempts, setAttempts] = useState(0);
  return (
    <div className="mp:grid mp:gap-3 mp:w-full mp:max-w-120 mp:text-foreground">
      {recovered ? (
        <p role="status" className="mp:m-0">
          {zh ? '宿主确认已恢复。' : 'The host confirmed recovery.'}
        </p>
      ) : (
        <ErrorState
          language={zh ? 'zh' : 'en'}
          title={zh ? '无法加载收藏' : 'Unable to load collections'}
          message={zh ? '请检查连接后重试。' : 'Check the connection and try again.'}
          retryLabel={zh ? '再试一次' : 'Try again'}
          retryingLabel={zh ? '正在尝试…' : 'Trying…'}
          retrying={externalRetry}
          onRetry={() => {
            setAttempts((count) => count + 1);
            return new Promise<void>((resolve, reject) => {
              window.setTimeout(
                () => (resolveNext ? resolve() : reject(new Error('Simulated failure'))),
                800,
              );
            });
          }}
        />
      )}
      <div className="mp:flex mp:gap-2 mp:flex-wrap">
        <Button
          size="compact"
          variant={externalRetry ? 'primary' : 'secondary'}
          aria-pressed={externalRetry}
          onClick={() => setExternalRetry((value) => !value)}
        >
          {zh ? '模拟外部重试中' : 'Simulate external retry'}
        </Button>
        <Button
          size="compact"
          variant={resolveNext ? 'primary' : 'secondary'}
          aria-pressed={resolveNext}
          onClick={() => setResolveNext((value) => !value)}
        >
          {zh ? '模拟请求完成' : 'Resolve next attempt'}
        </Button>
        <Button size="compact" variant="secondary" onClick={() => setRecovered((value) => !value)}>
          {recovered ? (zh ? '显示错误' : 'Show error') : zh ? '确认已恢复' : 'Confirm recovery'}
        </Button>
      </div>
      <output aria-label={zh ? '重试次数' : 'Retry attempts'} aria-live="polite">
        {zh ? `已请求 ${attempts} 次` : `${attempts} ${attempts === 1 ? 'attempt' : 'attempts'} requested`}
      </output>
      <p className="mp:m-0 mp:text-muted-foreground mp:text-caption">
        {zh
          ? '重试结果由本地模拟；只有宿主确认后才切换状态。'
          : 'Attempts are simulated locally; only the host confirms recovery.'}
      </p>
    </div>
  );
}
