# Liquid Motion System

The motion layer follows the same rule across controls. Update the accessible value when the application confirms it. Let an interruptible spring take the visual to that value.

## MotionProvider

```tsx
import { MotionProvider, Switch } from '@fantasy194/morphic';

export function Settings() {
  return (
    <MotionProvider stiffness={320} damping={0.76} attraction={0.65} radius={16} fusionBlur={4}>
      <Switch label="Autoplay" defaultChecked />
    </MotionProvider>
  );
}
```

| Prop | Default | Meaning |
| --- | --- | --- |
| `stiffness` | 320 | Positive spring constant for unit mass. Higher values respond faster. |
| `damping` | 0.76 | Positive damping ratio. A value of 1 is critically damped. |
| `attraction` | 0.65 | Strength from 0 to 1 for proximity and snapping. |
| `radius` | 16 | Positive fillet radius in drawing units. Controls may scale it locally. |
| `fusionBlur` | 4 | Softness of a joint in local drawing units, clamped to 0–10. Zero keeps the analytic edges sharp. |
| `reducedMotion` | System | Pass true to remove motion. A child cannot turn off a parent or OS reduction. |

Nested providers inherit omitted settings. `useMotion()` returns the effective settings. In server output the system preference defaults to reduced so the markup represents the current value.

## Hooks

`useSpring(target, options?)` returns a number. `useSpringEffect(target, onUpdate, options?)` writes values without rerendering a React component each frame. Options include `from` for an entrance, `immediate` to jump while dragging, `delay` in milliseconds, `precision`, `stiffness` and `damping`. A new target interrupts the old one. Do not derive an operation's success from spring progress.

```tsx
'use client';

import { useRef } from 'react';
import { useSpringEffect } from '@fantasy194/morphic';

export function Meter({ percent }: { percent: number }) {
  const bar = useRef<HTMLDivElement>(null);
  const value = Math.min(100, Math.max(0, percent));
  useSpringEffect(value / 100, x => {
    if (bar.current) bar.current.style.transform = 'scaleX(' + Math.min(1, Math.max(0, x)) + ')';
  });
  return (
    <div role="meter" aria-label="Level" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div ref={bar} style={{ height: 6, transformOrigin: 'left',
        transform: 'scaleX(' + value / 100 + ')', background: 'currentColor' }} />
    </div>
  );
}
```

## Shared elements, stagger and digits

`SharedLayout` scopes IDs. Render a single `SharedElement` with the same `layoutId` in a new location in one React commit. The outgoing visual hands its viewport bounds and current velocity to the incoming visual. Snapshot storage expires after that commit. It works for in-page changes, with unscaled parents, rather than cross-document navigation. Put transforms on a child and keep the moving visual out of clipping ancestors. Set `resize={false}` for position-only motion.

`Stagger` creates a div per child and delays entrance from the start, end or center. The wait is capped at 450 ms. Use it when inserting content. A new key replays the entrance and remounts the subtree, so avoid replaying a form with an unsaved draft.

`RollingNumber` keeps digit identity by place value. Use `format` for Intl.NumberFormat options and `locale` for the locale. The accessible text updates immediately. Put the component in an output or live region only when announcements are useful.

## Painting a joint

`FusionPair` belongs inside an SVG. The two centers and the three radii use the SVG view box. The shape is decorative. Keep the interactive element in HTML, or put a keyboard-operable target beside the paint group. A foreground glyph can remain sharp even as the joint softens.

```tsx
import { FusionPair } from '@fantasy194/morphic';

export function Pair({ distance }: { distance: number }) {
  return (
    <svg viewBox="0 0 240 100" aria-hidden="true" width={240}>
      <FusionPair
        x1={120 - distance / 2} y1={50} r1={36}
        x2={120 + distance / 2} y2={50} r2={28}
        fill="var(--mp-accent)" radius={16} fusionBlur={4}
      />
    </svg>
  );
}
```

Try distances of 78 and 140. A larger fillet radius extends the joining range. The blur softens the edge locally as the neck thins. It never changes the exact break distance. The component scales softness to the disk size and fades the effect out after separation. A provider can coordinate the setting across a form, and a pair can override it locally.

The separate multi-object filter uses a blur and an alpha threshold to construct its silhouette. Setting `fusionBlur={0}` removes the added edge softness while preserving that shape calculation.

## Headless core

```ts
import { fillet, threshold, createSpring } from '@fantasy194/morphic/core';

const bridge = fillet(0, 0, 52, 92, 0, 43, 16);
const cutoff = threshold(52, 43, 16);
const x = createSpring(92);
const unsubscribe = x.subscribe(value => console.log(value));
x.set(cutoff + 12);
// On teardown, call unsubscribe() and x.destroy().
```

Render `bridge?.d` with both source disks in the same fill. `fillet(x1,y1,r1,x2,y2,r2,radius)` returns four tangent points, the arc center offset `h`, neck width `neck` and bridge path `d`. It returns null for containment, zero or invalid radii and a detached neck. `threshold(r1,r2,radius)` is the upper center distance for a positive neck. `proximity(distance,range)` returns a clamped falloff from 1 to 0.

`materialDefaults` exposes shared settings. `stepSpring({value,velocity}, target, seconds, options?)` is a pure analytic step. Its zero-damping case is for explicit simulations. The interactive `createSpring(initial, options?)` controller requires positive damping. Read `value`, `velocity` and `target`, use `set(target, {immediate, delay})` to retarget, `configure(options)` to update parameters and `destroy()` when done. `onFrame(listener)` returns an unsubscribe function. The shared loop passes seconds and stops when its final subscriber leaves. The controller needs a browser animation-frame scheduler to advance.

The SVG filter renderer is separate. Apply it only to bounded background shapes or a mask. Keep text, icons, focus rings and interactive elements outside.
