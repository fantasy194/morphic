import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Calendar, Button, MotionProvider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

const params = new URLSearchParams(location.search);
const variant = params.get('case') ?? 'single';
const now = () => new Date(2024, 1, 29, 11, 45, 7);
const blocked = (day: string) => day === '2024-02-26';

function Example() {
  const [changes, setChanges] = useState<unknown[]>([]);
  const [submitted, setSubmitted] = useState(0);
  const [open, setOpen] = useState(false);
  const [accept, setAccept] = useState(false);
  const [value, setValue] = useState<string | null>('2024-02-28');
  const [disabled, setDisabled] = useState(false);
  const common = {
    label: 'Appointment',
    name: 'days',
    now,
    disabled,
    clearable: true,
    locale: params.get('locale') ?? 'en-US',
    onValueChange: (v: unknown) => setChanges((old) => [...old, v]),
    presentation: params.has('inline')
      ? ('inline' as const)
      : params.has('expand')
        ? ('expand' as const)
        : ('popover' as const),
  };
  function field() {
    switch (variant) {
      case 'range':
        return (
          <Calendar
            {...common}
            mode="range"
            confirm
            maxDays={5}
            isDateDisabled={blocked}
            min="2024-02-01"
            max="2024-03-15"
            name={['start', 'end']}
            quickSelect={[
              { label: 'Unavailable', value: { start: '2024-02-25', end: '2024-02-28' } },
              { label: 'Too long', value: { start: '2024-02-27', end: '2024-03-04' } },
              { label: 'Leap week', value: { start: '2024-02-27', end: '2024-03-02' } },
            ]}
          />
        );
      case 'controlled':
        return (
          <Calendar
            {...common}
            open={open}
            onOpenChange={setOpen}
            value={value}
            onValueChange={(v) => {
              common.onValueChange(v);
              if (accept) setValue(v);
            }}
          />
        );
      case 'multiple':
        return (
          <Calendar
            {...common}
            mode="multiple"
            maxSelections={params.has('empty') ? 6 : 3}
            quickSelect
            confirm={params.has('instant') ? false : undefined}
            defaultValue={params.has('empty') ? [] : ['2024-02-28']}
          />
        );
      case 'required-multiple':
        return (
          <Calendar
            {...common}
            mode="multiple"
            required
            quickSelect={[{ label: 'Empty', value: [] }]}
            defaultValue={['2024-02-28']}
          />
        );
      case 'expired':
        return (
          <Calendar
            {...common}
            mode="range"
            maxDays={3}
            defaultValue={{ start: '2024-02-26', end: '2024-02-29' }}
          />
        );
      case 'custom':
        return (
          <Calendar
            {...common}
            mode="range"
            type="datetime"
            disableFuture
            quickSelect={[
              {
                label: 'Latest',
                value: () => ({ start: '2024-02-29T11:30', end: '2024-02-29T11:45', endIsNow: true }),
              },
            ]}
          />
        );
      case 'manual':
        return (
          <Calendar
            {...common}
            type="datetime"
            mode="range"
            min="2024-02-28T10:15"
            disableFuture
            quickSelect
          />
        );
      case 'menu':
        return (
          <Calendar
            {...common}
            type="datetime"
            mode="range"
            precision="second"
            disableFuture
            quickSelect
            quickSelectLayout="menu"
          />
        );
      case 'hours':
        return <Calendar {...common} type="time" mode="range" min="08:00" max="18:00" quickSelect />;
      case 'second':
        return <Calendar {...common} type="time" precision="second" quickSelect />;
      case 'instant':
        return <Calendar {...common} mode="range" disableFuture quickSelect />;
      case 'required':
        return <Calendar {...common} required form="test" />;
      default:
        return <Calendar {...common} weekStartsOn={0} defaultValue="2024-02-29" />;
    }
  }
  return (
    <MotionProvider
      reducedMotion={params.has('still')}
      stiffness={params.has('slow') ? 20 : undefined}
      superellipse={4}
    >
      <main
        data-mp-palette="blue"
        dir={params.has('rtl') ? 'rtl' : 'ltr'}
        data-mp-theme={params.has('dark') ? 'dark' : 'light'}
      >
        <Button size="compact" onClick={() => setDisabled((prev) => !prev)}>
          Toggle disabled
        </Button>
        {variant === 'controlled' && (
          <Button size="compact" onClick={() => setAccept((prev) => !prev)}>
            Accept changes
          </Button>
        )}
        {variant === 'required' && field()}
        <form
          id="test"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted((n) => n + 1);
          }}
          onReset={(event) => {
            if (params.has('cancelReset')) event.preventDefault();
          }}
        >
          {variant !== 'required' && field()}
          <Button type="reset" size="compact">
            Reset form
          </Button>
          <Button type="submit" size="compact">
            Submit form
          </Button>
        </form>
        <span data-testid="calls">{JSON.stringify(changes)}</span>
        <span data-testid="submits">{submitted}</span>
      </main>
    </MotionProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Example />
  </StrictMode>,
);
