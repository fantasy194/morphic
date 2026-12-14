# Liquid Motion System

The motion layer follows the same rule across controls. Update the accessible value when the application confirms it. Let an interruptible spring take the visual to that value.

## MotionProvider

```tsx
import { Input, MotionProvider, Switch } from '@fantasy194/morphic';

export function Settings() {
  return (
    <MotionProvider stiffness={320} damping={0.76} attraction={0.65} radius={16} fusionBlur={4} superellipse={3.5}>
      <Input label="Collection name" />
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
| `fusionBlur` | 4 | Softness from 0 to 10 in local drawing units. Zero preserves the analytic arcs and disables motion blur on number reels. |
| `superellipse` | 3 | Lamé exponent from 2 to 5 for rectangular corners. Higher values keep the edges straight for longer. |
| `reducedMotion` | System | Pass true to remove motion. A child cannot turn off a parent or OS reduction. |

Nested providers inherit omitted settings. `useMotion()` returns the effective settings. In server output the system preference defaults to reduced so the markup represents the current value.

## Corner shape

Adjust **Superellipse** in the playground to compare the field, the selector and the live examples. You can type a fractional value like 3.5. The site remembers the exponent on this device. Presets only change the material. Reset restores the default 3.

An exponent of 2 produces circular or elliptical corners. At 3 the corner eases into both straight edges. At 5 the surface is closer to a rectangle. The exponent controls the profile inside each corner. The `radius` setting separately controls the concave arc between two bodies.

`Input`, `Button`, `MagneticButton`, `Accordion`, `Checkbox` and overlay surfaces use the native CSS corner shape where supported. On other engines a smaller circular radius approximates higher exponents. `SegmentedControl`, `GooeyTabs`, `ChatComposer` and `Select` use SVG curves for the main surfaces in every engine. The arrow disk of a Select, slider stops, switch thumbs and the ends of Filter Chips retain the circles needed for exact tangency.

To give one part of an app a different profile, nest a provider. Finite values are clamped to 2–5. An omitted or non-finite value inherits the nearest provider.

```tsx
<MotionProvider superellipse={3.5} fusionBlur={4}>
  <Input label="Collection name" />
  <MotionProvider superellipse={2}>
    <Input label="Search" type="search" />
  </MotionProvider>
</MotionProvider>
```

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

## One traveler, three uses

An active surface expands where it is, moves as one piece, then contracts to fit its destination. The label and hit target stay put. A new destination can interrupt the motion.

| Choose | When | Example |
| --- | --- | --- |
| `SegmentedControl` | One value changes within a view | Grid or list |
| `GooeyTabs` | A tab selects its associated panel | All tracks or favorites |
| `SharedLayout` and `SharedElement` | An object moves between containers | A thumbnail becomes the large preview |

Segments and tabs use the same adjustable superellipse at both ends of the track. The highlight follows the curve with a 4px gap at rest, or 3px in the compact playground. During travel it expands into that space. The track, labels and pointer targets stay still.

`SharedLayout` scopes IDs. Render a single `SharedElement` with the same `layoutId` in a new location in one React commit. The outgoing visual hands its viewport bounds and current velocity to the incoming visual. Snapshot storage expires after that commit. It works for in-page changes, with unscaled parents, rather than cross-document navigation. Put transforms on a child and keep the moving visual out of clipping ancestors. Set `resize={false}` for position-only motion.

`Stagger` creates a div per child and delays entrance from the start, end or center. The wait is capped at 450 ms. Use it when inserting content. A new key replays the entrance and remounts the subtree, so avoid replaying a form with an unsaved draft.

`RollingNumber` keeps digit identity by place value. Use `format` for Intl.NumberFormat options and `locale` for the locale. A moving reel softens in proportion to its speed and clears on rest. Stationary digits, signs, separators and units stay sharp. The accessible text updates immediately. Put the component in an output or live region only when announcements are useful.

## Arrival and repeated events

`SourceToast` grows from its persistent button and returns to it on dismissal. While it is open, changing the title, description or `notificationKey` sends a short wave across the capsule and restarts its dismissal timer. Give identical messages different keys to indicate separate events. A rerender with the same content and key leaves the timer alone. Hover, keyboard focus and a hidden page pause the timer.

Set `ripple={false}` over dense content to retain the capsule response without the surrounding wave. The default wave is a local, pointer-transparent SVG. The component never samples the host page. For live counters that update every frame, use `RollingNumber` outside the notification. Reduced motion immediately shows the current message without either effect.

`GooeyDraggable` responds to proximity during preview. The receiving disk and its outer ring rebound only after `attached` becomes true. `LiquidSlider` contracts around the maximum symbol after its two disks fuse. Its value updates independently of the animation. Keep actions in `onValueCommitted` so canceling a drag leaves them untouched.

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

Try distances of 78 and 140. A larger fillet radius extends the joining range. The same renderer as Filter Chips softens the bridge before drawing the two crisp disks. A thinning bridge briefly gains extra softness. It never changes the exact break distance. The effect ends on separation or containment. A provider can coordinate the setting across a form, and a pair can override it locally.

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
