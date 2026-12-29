import { useRef, useState } from 'react';
import { Button, Icon, Input, Slider, Switch, useMotion } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const input = useRef<HTMLInputElement>(null);
  const { reducedMotion } = useMotion();
  const [query, setQuery] = useState(zh ? '列出本周待办任务' : 'Show this week’s tasks');
  const [busy, setBusy] = useState(true);
  const [dots, setDots] = useState(true);
  const [paused, setPaused] = useState(false);
  const [period, setPeriod] = useState(1.28);

  function update(next: boolean) {
    setBusy(next && !!query.trim());
    setPaused(false);
  }

  return (
    <div className="mp:w-full mp:grid mp:gap-13">
      <div className="mp:flex mp:items-center mp:flex-wrap mp:gap-y-1 mp:gap-x-3">
        <span role="status" className="mp:me-auto mp:text-brand mp:text-body mp:font-emphasis">
          {busy ? (zh ? '查询中' : 'Searching') : zh ? '待查询' : 'Ready'}
        </span>
        <Switch label={zh ? '点阵' : 'Dots'} checked={dots} onCheckedChange={setDots} />
        {!reducedMotion && (
          <Button
            variant="secondary"
            size="compact"
            disabled={!busy}
            onClick={() => setPaused((previous) => !previous)}
          >
            {paused ? (zh ? '继续' : 'Resume') : zh ? '暂停' : 'Pause'}
          </Button>
        )}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) update(true);
        }}
      >
        <Input
          ref={input}
          label={zh ? '查询任务' : 'Find tasks'}
          hideLabel
          name="query"
          value={query}
          style={{ height: 56, fontSize: 16, paddingInlineStart: 20 }}
          placeholder={zh ? '输入查询内容' : 'Enter a query'}
          loading={busy && { dots, period, paused }}
          onValueChange={(value) => {
            setQuery(value);
            update(false);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !event.nativeEvent.isComposing) update(false);
          }}
          endAction={{
            label: busy ? (zh ? '停止查询' : 'Stop search') : zh ? '开始查询' : 'Start search',
            icon: <Icon name={busy ? 'x' : 'arrow-up'} />,
            disabled: !busy && !query.trim(),
            onClick: () => {
              update(!busy);
              input.current?.focus();
            },
          }}
        />
      </form>
      {!reducedMotion && (
        <Slider
          label={zh ? '循环间隔' : 'Wave interval'}
          value={period}
          onValueChange={setPeriod}
          min={0.8}
          max={2.4}
          step={0.04}
          suffix=" s"
        />
      )}
    </div>
  );
}
