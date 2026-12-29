import { useEffect, useRef, useState } from 'react';
import { Button, Icon, Input, Switch } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [name, setName] = useState('');
  const [proposal, setProposal] = useState('');
  const [phase, setPhase] = useState<'idle' | 'working' | 'error' | 'refused'>('idle');
  const [accept, setAccept] = useState(true);
  const [simulateError, setSimulateError] = useState(false);
  const request = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      request.current += 1;
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function change(next: string) {
    request.current += 1;
    setName(next);
    setProposal('');
    setPhase('idle');
  }

  function suggest() {
    const id = ++request.current;
    const source = name.trim();
    const fail = simulateError;
    setProposal('');
    setPhase('working');
    timer.current = setTimeout(() => {
      if (id !== request.current) return;
      if (fail) {
        setPhase('error');
        return;
      }
      setProposal(source ? `${source} Studio` : 'North Studio');
      setPhase('idle');
    }, 700);
  }

  function apply() {
    if (!accept) {
      setPhase('refused');
      return;
    }
    change(proposal);
  }

  return (
    <div className="mp:w-full mp:max-w-105 mp:grid mp:gap-3" aria-busy={phase === 'working'}>
      <Input
        label={zh ? '项目名称' : 'Project name'}
        name="project"
        required
        requiredIndicator={zh ? '必填' : 'Required'}
        value={name}
        onValueChange={change}
        placeholder={zh ? '输入名称，或获取建议' : 'Enter a name or request a suggestion'}
        hint={
          zh
            ? '建议在本地模拟生成；编辑内容不会被旧结果覆盖。'
            : 'Suggestions are simulated locally. Editing prevents an older result from replacing your draft.'
        }
        endAction={{
          label:
            phase === 'working'
              ? zh
                ? '正在生成建议'
                : 'Generating suggestion'
              : zh
                ? '生成建议'
                : 'Generate suggestion',
          disabled: phase === 'working',
          onClick: suggest,
          icon: <Icon name="sparkles" size={18} />,
        }}
      />
      <div className="mp:flex mp:gap-y-0 mp:gap-x-4 mp:flex-wrap">
        <Switch label={zh ? '接受建议' : 'Accept proposal'} checked={accept} onCheckedChange={setAccept} />
        <Switch
          label={zh ? '模拟失败' : 'Simulate failure'}
          checked={simulateError}
          onCheckedChange={setSimulateError}
        />
      </div>
      <div
        role="status"
        aria-live="polite"
        className="mp:text-muted-foreground mp:text-label mp:wrap-anywhere"
      >
        {phase === 'working' && (zh ? '正在生成建议…' : 'Generating a suggestion…')}
        {phase === 'error' && (zh ? '未能生成建议，请重试。' : 'Could not generate a suggestion. Try again.')}
        {phase === 'refused' &&
          (zh
            ? '宿主未接受建议，原内容已保留。'
            : 'The host declined the proposal. Your draft is unchanged.')}
        {proposal && (
          <span>
            {zh ? '建议：' : 'Suggestion: '}
            {proposal}
          </span>
        )}
      </div>
      {proposal && (
        <div>
          <Button onClick={apply}>{zh ? '使用建议' : 'Use suggestion'}</Button>
        </div>
      )}
    </div>
  );
}
