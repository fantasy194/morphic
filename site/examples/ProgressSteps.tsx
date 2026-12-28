import { useState } from 'react';
import { Button, LiquidTransition } from '@fantasy194/morphic';

export default function Example({ locale = 'en' }: { locale?: string } = {}) {
  const zh = locale.startsWith('zh');
  const [active, setActive] = useState(1);
  const [completed, setCompleted] = useState<number[]>([0, 2]);
  return (
    <div style={{ width: '100%', display: 'grid', gap: 18 }}>
      <LiquidTransition
        label={zh ? '准备步骤' : 'Preparation steps'}
        steps={zh ? ['信息', '审核', '素材', '发布'] : ['Details', 'Review', 'Assets', 'Publish']}
        active={active}
        completed={completed}
        completedLabel={zh ? '已完成' : 'Completed'}
        disabledSteps={[3]}
        onStepSelect={setActive}
      />
      <Button
        variant="secondary"
        onClick={() =>
          setCompleted((previous) =>
            previous.includes(active) ? previous.filter((i) => i !== active) : [...previous, active],
          )
        }
      >
        {zh ? '切换当前步骤的完成状态' : 'Toggle completion of current step'}
      </Button>
    </div>
  );
}
