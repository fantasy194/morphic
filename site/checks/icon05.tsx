import { Icon } from '../../src/icon';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { Button, IconButton, MagneticButton } from '../../src/controls';
import { MotionProvider } from '../../src/motion';
import '@fantasy194/morphic/styles.css';

const icon = <Icon name="plus" size={18} />;

function Checks() {
  const [count, setCount] = React.useState(0);
  const [submitted, setSubmitted] = React.useState(0);
  const [pressed, setPressed] = React.useState(false);
  const ref = React.useRef<HTMLButtonElement>(null);
  return (
    <main>
      <h1>Icon buttons</h1>
      <section>
        <IconButton label="Add task" ref={ref} onClick={() => setCount((n) => n + 1)}>
          {icon}
        </IconButton>
        <IconButton
          label="Compact task action"
          size="compact"
          variant="secondary"
          onClick={() => setCount((n) => n + 1)}
        >
          {icon}
        </IconButton>
        <IconButton label="Disabled action" disabled>
          {icon}
        </IconButton>
        <IconButton label="Toggle bookmark" aria-pressed={pressed} onClick={() => setPressed((v) => !v)}>
          {icon}
        </IconButton>
        <Button size="compact">Compact text</Button>
        <MagneticButton size="compact">Compact magnetic</MagneticButton>
      </section>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted((n) => n + 1);
        }}
      >
        <IconButton label="Default form action">{icon}</IconButton>
        <IconButton label="Submit form" type="submit">
          {icon}
        </IconButton>
      </form>
      <MotionProvider reducedMotion>
        <section>
          <IconButton label="Reduced action">{icon}</IconButton>
        </section>
      </MotionProvider>
      <Button onClick={() => ref.current?.focus()}>Focus add</Button>
      <output data-testid="count">{count}</output>
      <output data-testid="submitted">{submitted}</output>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Checks />);
