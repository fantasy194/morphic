import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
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
import './fixture.css';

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

function ShapeChecks() {
  const [exponent, setExponent] = React.useState(2);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const accordionRef = React.useRef<HTMLDivElement>(null);
  return (
    <main id="shape-harness" style={{ display: 'grid', gap: 12, padding: 24, maxWidth: 480 }}>
      <Input label="Project" defaultValue="Default exponent" />
      <MotionProvider superellipse={exponent}>
        <button type="button" onClick={() => setExponent(2)}>
          Set exponent 2
        </button>
        <button type="button" onClick={() => setExponent(5)}>
          Set exponent 5
        </button>
        <button type="button" onClick={() => inputRef.current?.focus()}>
          Focus custom input
        </button>
        <button type="button" onClick={() => buttonRef.current?.focus()}>
          Focus primary button
        </button>
        <button type="button" onClick={() => accordionRef.current?.setAttribute('data-ref-ok', 'yes')}>
          Inspect accordion ref
        </button>
        <Input label="Adaptive input" id="adaptive-input" name="adaptive" defaultValue="Example" />
        <Input
          label="Custom input"
          id="custom-input"
          ref={inputRef}
          error="Needs attention"
          style={{
            width: '234px',
            backgroundColor: 'rgb(225, 242, 249)',
            border: '3px solid rgb(22, 60, 94)',
            borderRadius: '19px',
            color: 'rgb(24, 38, 58)',
          }}
        />
        <Input label="Disabled input" disabled />
        <Button
          ref={buttonRef}
          data-testid="shape-primary"
          onClick={() => document.body.setAttribute('data-primary-clicked', 'yes')}
        >
          Primary
        </Button>
        <Button variant="secondary" data-testid="shape-secondary">
          Secondary
        </Button>
        <Button variant="ghost" data-testid="shape-ghost">
          Ghost
        </Button>
        <MagneticButton data-testid="shape-magnetic">Magnetic</MagneticButton>
        <Button
          aria-label="Circle action"
          data-testid="shape-circle"
          style={{ width: 44, height: 44, borderRadius: '50%' }}
        >
          +
        </Button>
        <Checkbox label="Adaptive checkbox" />
        <Switch label="Circular switch" />
        <Accordion
          ref={accordionRef}
          headingLevel={2}
          items={[{ value: 'one', title: 'Panel', content: 'Details' }]}
        />
      </MotionProvider>
    </main>
  );
}

const root = document.getElementById('root')!;
const shapeMode = new URLSearchParams(window.location.search).get('shape');
if (shapeMode === 'hydrate') {
  const content = <ShapeChecks />;
  root.innerHTML = renderToString(content);
  root.setAttribute('data-hydration-errors', '0');
  hydrateRoot(root, content, {
    onRecoverableError: () => root.setAttribute('data-hydration-errors', '1'),
  });
} else {
  createRoot(root).render(shapeMode === '1' ? <ShapeChecks /> : <FormChecks />);
}
