import * as React from 'react';
import { createRoot } from 'react-dom/client';
import {
  Accordion,
  Button,
  Checkbox,
  Input,
  MagneticButton,
  MotionProvider,
  RadioGroup,
  Switch,
} from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

function FormChecks() {
  const [refused, setRefused] = React.useState(0);
  const [enabled, setEnabled] = React.useState(false);
  const [choice, setChoice] = React.useState('first');
  const [actions, setActions] = React.useState(0);
  const [submits, setSubmits] = React.useState(0);
  const [submitted, setSubmitted] = React.useState('');
  return (
    <MotionProvider>
      <main>
        <h1>Form controls verification</h1>
        <form
          id="example-form"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget).entries())));
            setSubmits((count) => count + 1);
          }}
        >
          <Input
            label="Project"
            name="project"
            defaultValue="Morphic"
            hint="A project name"
            error="Example error"
          />
          <Switch label="Show grid" name="grid" defaultChecked />
          <Switch
            label="Rejected change"
            checked={false}
            onCheckedChange={() => setRefused((count) => count + 1)}
          />
          <Checkbox label="Agree" name="agree" />
          <Checkbox
            label="Controlled checkbox"
            name="controlled"
            checked={enabled}
            onCheckedChange={setEnabled}
          />
          <Checkbox label="Mixed" indeterminate />
          <RadioGroup
            label="Density"
            name="density"
            defaultValue="comfortable"
            items={[
              { value: 'comfortable', label: 'Comfortable' },
              { value: 'compact', label: 'Compact' },
              { value: 'disabled', label: 'Disabled', disabled: true },
            ]}
          />
          <RadioGroup
            label="Controlled choice"
            name="choice"
            value={choice}
            onValueChange={setChoice}
            items={[
              { value: 'first', label: 'First choice' },
              { value: 'second', label: 'Second choice' },
            ]}
          />
          <RadioGroup
            label="Initially empty"
            name="empty"
            items={[
              { value: 'empty-one', label: 'Empty one' },
              { value: 'empty-two', label: 'Empty two' },
            ]}
          />
          <div className="controls">
            <Button onClick={() => setActions((count) => count + 1)}>Run action</Button>
            <Button type="submit">Submit form</Button>
            <Button type="reset" variant="secondary">
              Reset form
            </Button>
          </div>
          <output data-testid="refused">{refused}</output>
          <output data-testid="actions">{actions}</output>
          <output data-testid="submits">{submits}</output>
          <output data-testid="submitted">{submitted}</output>
        </form>
        <form onReset={(event) => event.preventDefault()}>
          <Switch label="Canceled reset" />
          <Button type="reset">Cancel reset</Button>
        </form>
        <form id="external-form">
          <Button type="reset">Reset external</Button>
        </form>
        <section aria-label="External form controls">
          <Switch label="External switch" form="external-form" name="external" defaultChecked />
          <RadioGroup
            label="External choice"
            form="external-form"
            name="external-choice"
            defaultValue="outside-a"
            items={[
              { value: 'outside-a', label: 'Outside A' },
              { value: 'outside-b', label: 'Outside B' },
            ]}
          />
        </section>
        <section aria-label="Magnetic button test" className="field">
          <MagneticButton>Magnetic action</MagneticButton>
        </section>
        <Accordion
          headingLevel={2}
          multiple
          items={[
            { value: 'a', title: 'First panel', content: 'First content' },
            { value: 'b', title: 'Second panel', content: 'Second content' },
          ]}
        />
        <MotionProvider reducedMotion>
          <Switch label="Reduced motion switch" />
        </MotionProvider>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(<FormChecks />);
