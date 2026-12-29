import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  Button,
  Input,
  InputGroup,
  InputGroupInput,
  MorphicProvider,
  MotionProvider,
  SegmentedControl,
  Switch,
  cn,
  morphicPalettes,
  useMorphicDensity,
  useMotion,
} from '../dist/index.js';

test('scoped density inherits without losing a native numeric size or an explicit control override', () => {
  function Settings() {
    const density = useMorphicDensity();
    const motion = useMotion();
    return h(
      'output',
      null,
      [density, motion.superellipse, motion.stiffness, motion.reducedMotion].join('/'),
    );
  }
  const markup = renderToStaticMarkup(
    h(
      MotionProvider,
      { stiffness: 380, reducedMotion: true },
      h(
        MorphicProvider,
        {
          palette: 'cyan',
          mode: 'dark',
          density: 'compact',
          motion: { superellipse: 4, reducedMotion: false },
        },
        h(MorphicProvider, { className: 'local' }, h(Settings)),
        h(InputGroup, null, h(InputGroupInput, { size: 23, label: 'Name' })),
        h(Button, null, 'Save'),
        h(Switch, { label: 'Edit' }),
        h(SegmentedControl, {
          label: 'View',
          items: [
            { value: 'in', label: 'Inbox' },
            { value: 'out', label: 'Sent' },
          ],
        }),
        h(MorphicProvider, { density: 'default' }, h(Settings)),
        h(Button, { size: 'default' }, 'Cancel'),
      ),
    ),
  );
  assert.match(markup, /compact\/4\/380\/true/);
  assert.match(markup, /default\/4\/380\/true/);
  assert.match(markup, /data-mp-palette="cyan"/);
  assert.match(markup, /data-mp-theme="dark"/);
  assert.match(markup, /size="23"/);
  assert.match(markup, /mp-switch--compact/);
  assert.match(markup, /mp-segments--compact/);
  assert.equal(markup.match(/mp-button--compact/g)?.length, 1);
  assert.equal(morphicPalettes.length, 8);
});

test('cn handles utility conflicts without merging host classes or discarding color roles', () => {
  const classes = cn(
    'host p-2 mp:p-2 mp:text-foreground mp:text-caption',
    false,
    ['mp:p-4', { 'mp:text-title': true }],
    'p-4',
  );
  assert.equal(classes, 'host p-2 mp:text-foreground mp:p-4 mp:text-title p-4');
  assert.equal(
    cn(
      'mp:min-h-control mp:text-control mp:font-control mp:font-emphasis mp:leading-label',
      'mp:min-h-10 mp:text-control-sm mp:leading-copy mp:font-bold',
    ),
    'mp:font-control mp:min-h-10 mp:text-control-sm mp:leading-copy mp:font-bold',
  );
  assert.equal(
    cn('mp:bg-accent', 'mp:hover:bg-brand', 'mp:bg-secondary'),
    'mp:hover:bg-brand mp:bg-secondary',
  );
});
