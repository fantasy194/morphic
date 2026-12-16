import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Accordion, Button, Checkbox, Switch } from '../../src/controls';
import { Input } from '../../src/field-surfaces';
import { FilterChips } from '../../src/filter-chips';
import { LiquidSlider } from '../../src/liquid';
import { MotionProvider } from '../../src/motion';
import { Select } from '../../src/select';
import { GooeyTabs, RadioGroup, SegmentedControl } from '../../src/selection';
import { ChatComposer } from '../../src/composer';
import { SourceToast } from '../../src/source-toast';
import '@fantasy194/morphic/styles.css';

const amounts = [0, 0.5, 1, 1.5];

function FeedbackChecks() {
  return (
    <main>
      <h1>Interaction feedback</h1>
      {amounts.map((amount) => (
        <section key={amount} data-amount={amount} style={{ '--mp-feedback': amount } as React.CSSProperties}>
          <h2>Intensity {amount}</h2>
          <Checkbox label={'Checkbox ' + amount} />
          <Button>Button {amount}</Button>
        </section>
      ))}
      <MotionProvider reducedMotion>
        <section data-reduced>
          <h2>Explicit reduced motion</h2>
          <Checkbox label="Reduced checkbox" />
          <Button>Reduced button</Button>
        </section>
      </MotionProvider>
      <section data-controls>
        <h2>Related controls</h2>
        <Switch label="Switch" />
        <RadioGroup
          label="Density"
          defaultValue="a"
          items={[
            { value: 'a', label: 'Cozy' },
            { value: 'b', label: 'Compact' },
          ]}
        />
        <Checkbox label="Disabled checkbox" disabled />
        <div className="wide">
          <Input label="Input" defaultValue="Clear text" />
        </div>
        <div className="wide">
          <Select
            label="Select"
            defaultValue="a"
            items={[
              { value: 'a', label: 'One' },
              { value: 'b', label: 'Two' },
            ]}
          />
        </div>
        <div className="wide">
          <FilterChips
            label="Chips"
            defaultValue={['a']}
            items={[
              { value: 'a', label: 'Selected' },
              { value: 'b', label: 'Available' },
            ]}
          />
        </div>
        <SegmentedControl
          label="Layout"
          items={[
            { value: 'a', label: 'First' },
            { value: 'b', label: 'Second' },
          ]}
        />
        <div className="wide">
          <GooeyTabs
            label="Pages"
            items={[
              { value: 'a', label: 'A', content: 'Panel A' },
              { value: 'b', label: 'B', content: 'Panel B' },
            ]}
          />
        </div>
        <div className="wide">
          <LiquidSlider label="Volume" defaultValue={50} />
        </div>
        <div className="wide">
          <Accordion items={[{ value: 'a', title: 'Details', content: 'Content' }]} />
        </div>
        <div className="wide">
          <ChatComposer
            className="mp-feedback-target"
            label="Composer"
            defaultValue="Message"
            onSend={() => {}}
            onAttach={() => {}}
          />
        </div>
        <div className="wide">
          <SourceToast sourceLabel="Notify" title="Ready" />
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<FeedbackChecks />);
