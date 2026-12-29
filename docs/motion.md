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
| `fusionBlur` | 4 | Softness from 0 to 10 in local drawing units. Zero preserves the analytic arcs and disables motion blur on number reels and changing labels. |
| `superellipse` | 3 | Lamé exponent from 2 to 5 for rectangular corners. Higher values keep the edges straight for longer. |
| `reducedMotion` | System | Pass true to remove motion. A child cannot turn off a parent or OS reduction. |

Nested providers inherit omitted settings. `useMotion()` returns the effective settings. In server output the system preference defaults to reduced so the markup represents the current value.

## Corner shape

Adjust **Superellipse** in the playground to compare the field, the selector and the live examples. You can type a fractional value like 3.5. The site remembers the exponent on this device. Presets only change the material. Reset restores the default 3.

An exponent of 2 produces circular or elliptical corners. At 3 the corner eases into both straight edges. At 5 the surface is closer to a rectangle. The exponent controls the profile inside each corner. The `radius` setting separately controls the concave arc between two bodies.

`Input`, segmented `RadioGroup`, `GooeyTabs`, `Composer` and `Select` use SVG curves in every engine. A cleared input returns to the base field’s contour. Only the joining end rounds into a circle as an action separates. The opposite corners keep the global exponent. Slider stops, switch thumbs and the ends of Filter Chips retain the circles needed for exact tangency.

`Button`, `Accordion`, `Checkbox` and CSS overlay surfaces use native CSS corner shapes where supported. A smaller circular radius approximates higher exponents on older engines.

To give one part of an app a different profile, nest a provider. Finite values are clamped to 2–5. An omitted or non-finite value inherits the nearest provider.

```tsx
<MotionProvider superellipse={3.5} fusionBlur={4}>
  <Input label="Collection name" />
  <MotionProvider superellipse={2}>
    <Input label="Search" type="search" />
  </MotionProvider>
</MotionProvider>
```

## Interaction feedback

Pressure is a visual token. The default intensity is `1`. It is independent of the magnetic attraction between objects and the spring that moves a selection. The playground's **Press feedback** slider lets you compare strengths on a real checkbox. Its value persists in that browser and Reset restores the default.

| CSS token | Default | Effect |
| --- | --- | --- |
| `--mp-feedback` | `1` | Scales extra hover and press deformation. Values clamp to 0–1.5. |
| `--mp-feedback-duration` | `200ms` | Duration of CSS press recovery. Some surfaces use a shorter attack. |
| `--mp-feedback-ease` | `cubic-bezier(0.2, 1.3, 0.3, 1)` | Recovery curve for CSS-driven surfaces. |

```css
/* Set the default on the document, including popups rendered under body. */
:root {
  --mp-feedback: 1;
}

.dense-workspace {
  --mp-feedback: 0.5;
}

.quiet-action {
  --mp-feedback: 0;
}
```

The background responds to a press. The hit target and foreground keep their dimensions. At zero the control still has focus, hover contrast and a visible selected state. Setting `--mp-feedback` changes pressure only. Use `MotionProvider reducedMotion` to remove nonessential motion throughout the component tree. An operating-system request to reduce motion takes precedence.

Spring-driven controls such as `Button` use the provider's stiffness and damping for recovery. The CSS duration and easing tokens affect CSS transitions. Set `magnetic` on a button to make the label, icon and material travel together. `strength` overrides the provider's `attraction`. The hit target stays in place. On a destructive table action, set `destructive: true`. Use `data-mp-feedback="off"` on a plain Morphic button to keep its material still.

When a button changes from “Bookmark” to “Remove bookmark”, its intrinsic width follows a spring. A longer label that wraps also changes the height. A second click can redirect both spring values. A fixed width remains under the caller's control. Reduced motion applies the final size immediately.

Portaled popups follow the theme, outline, focus and feedback tokens of their trigger, even when a setting changes while a menu is open.

## Floating surfaces

`--mp-floating` sets the fill of menus, dialogs and token suggestions. Each palette uses white in light mode and a lighter shade of its neutral surface in dark mode. A row menu carries this color through its join to the open button. A filter panel or select sheet keeps its field's material.

Each floating surface uses a solid one-pixel outline. Read its resolved color from `--mp-floating-outline` on the surface. The default mixes 23% local accent with 77% floating fill. Set `--mp-floating-border` to a CSS color when a container needs a stronger edge. The previous numeric `--mp-elevation` setting no longer applies.

```css
.task-board {
  --mp-floating-border: color-mix(in srgb, var(--mp-accent) 36%, var(--mp-floating));
}
```

Connected menus, choices and popovers trace the outside contour as it changes. No line crosses the join. Detached surfaces retain their own perimeter. Forced colors use a system boundary. Focus rings, selected rows and modal backdrops keep their separate purposes.

## Focus and selection

Tab moves focus. A pressed state lasts for the press. A selected value persists until the application changes it. Try tabbing to an unchecked checkbox, holding Space, releasing it and moving on. The focus signal leaves and the check stays.

Text fields tint the whole editable body. One mask covers its joined shapes so the tint stays even as the field grows or an action separates. A focused action has its own material. Segments and tabs use a neutral contact face inset 2px along the same superellipse as the selection. A slider carries a mark under its thumb. In `FusionField`, both grips fill and their dots reverse color. A pointer drag uses the grip itself for feedback.

| CSS token | Default | Effect |
| --- | --- | --- |
| `--mp-focus` | `#6031d7` light, `#c0adff` dark in violet | Focus ink. Filled actions use contrasting foreground ink. |
| `--mp-focus-size` | `4px` | Thickness of the mark on compact controls. |
| `--mp-focus-span` | `44px` | Maximum length on actions that use a mark. |
| `--mp-focus-wash` | `10%` | Amount of focus color mixed into editable surfaces. Use a percentage. |
| `--mp-focus-time` | `260ms` | Arrival time for the field tint and action marks. |
| `--mp-focus-halo` | `4px` | Spread of the soft tint on compact controls such as checkboxes. |
| `--mp-focus-width` | `2px` | Width of the high-contrast and fallback outline. |
| `--mp-focus-gap` | `2px` | Clearance around a small moving target or its fallback outline. |

```css
.project-editor {
  --mp-focus-size: 5px;
  --mp-focus-span: 36px;
  --mp-focus-wash: 8%;
}
```

Keep focus visible in every palette. Reduced motion applies the final state immediately. Forced colors restore a system outline for actions and fields. Native focus stays on the original input or button. The library only styles its own targets.

## Multiline fields

Use `MotionProvider` stiffness and damping to tune how the composer and token field make room for a new line. The natural height is measured independently of the moving frame. The input stays mounted and its text remains sharp. The same spring can change direction as soon as the user deletes a line. No additional press intensity is needed for resizing.

## Hooks

Use `MorphicProgress` for progress toward a goal. The meter below illustrates how to connect a spring to a measured level with a separate accessible value.

`useSpring(target, options?)` returns a number. `useSpringEffect(target, onUpdate, options?)` writes values without rerendering a React component each frame. Options include `from` for an entrance, `immediate` to jump while dragging, `delay` in milliseconds, `precision`, `stiffness` and `damping`. A new target interrupts the old one. Do not derive an operation's success from spring progress.

Both hooks preserve momentum by default. Set `resetVelocity: true` to start a changed target from rest at the current position. Calendar uses `resetVelocity: open` so a closing panel can reverse without slipping out from under the pointer between press and release.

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
| `RadioGroup segmented` | One value changes within a view | Grid or list |
| `GooeyTabs` | A tab selects its associated panel | All tracks or favorites |
| `SharedLayout` and `SharedElement` | An object moves between containers | A thumbnail becomes the large preview |

Segments and tabs use the same adjustable superellipse at both ends of the track. The highlight follows the curve with a 4px gap at rest, or 3px in the compact playground. During travel it expands into that space. The track, labels and pointer targets stay still.

`SharedLayout` scopes IDs. Render a single `SharedElement` with the same `layoutId` in a new location in one React commit. The outgoing visual hands its viewport bounds and current velocity to the incoming visual. Snapshot storage expires after that commit. It works for in-page changes, with unscaled parents, rather than cross-document navigation. Put transforms on a child and keep the moving visual out of clipping ancestors. Set `resize={false}` for position-only motion.

`Stagger` creates a div per child and delays entrance from the start, end or center. The wait is capped at 450 ms. Use it when inserting content. A new key replays the entrance and remounts the subtree, so avoid replaying a form with an unsaved draft.

`RollingNumber` keeps digit identity by place value. Use `format` for Intl.NumberFormat options and `locale` for the locale. A moving reel softens in proportion to its speed and clears on rest. Stationary digits, signs, separators and units stay sharp. The accessible text updates immediately. Put the component in an output or live region only when announcements are useful.

## Changing short labels

Use `TextTransition` for a short, accepted status. The outgoing label rises while the incoming label rolls up from below. Each compresses and softens briefly. `direction="down"` reverses the travel. A rapid reversal reuses the in-flight label. The current text is available immediately to assistive technology. `reducedMotion` settles the label and its dimensions without travel.

```tsx
<Badge
  tone={ready ? 'success' : 'warning'}
  icon={<Icon name={ready ? 'circle-check' : 'circle-alert'} size={14} />}
>
  {ready ? 'Ready' : 'Needs review'}
</Badge>
```

`Button` and `Badge` apply this to direct string labels. With mixed content, wrap just the changing phrase in `<TextTransition>{label}</TextTransition>`. The button owns the size of the entire surface. Other labels animate their intrinsic bounds. Fixed dimensions remain fixed. For numbers, use `RollingNumber`. For an interactive panel, use `ContentTransition` so its children keep their identity.

## Arrival and repeated events

`SourceToast` grows from its persistent button and returns to it on dismissal. While it is open, changing the title, description or `notificationKey` sends a short wave across the capsule and restarts its dismissal timer. Give identical messages different keys to indicate separate events. A rerender with the same content and key leaves the timer alone. Hover, keyboard focus and a hidden page pause the timer.

Use `items` for a stack of independent arrivals. The same source feeds each capsule, with a separate action, lifetime and dismissal per item. The newest notification is closest to the bell. `maxVisible` and available height bound the visible set. With `placement="auto"`, a source in document flow grows downward. A fixed, absolute or sticky source uses the side with more room. Queued notifications start their timers when they become visible. `onSourcePress` lets the bell trigger an action. Without it, pressing the bell focuses the newest visible notification.

Set `ripple={false}` over dense content to retain the capsule response without the surrounding wave. The default wave is a local, pointer-transparent SVG. The component never samples the host page. For live counters that update every frame, use `RollingNumber` outside the notification. Reduced motion immediately shows the current message without either effect.

`GooeyDraggable` responds to proximity during preview. The receiving disk and its outer ring rebound only after `attached` becomes true. `Slider magneticStop` contracts around the maximum symbol after its two disks fuse. Its value updates independently of the animation. Keep actions in `onValueCommitted` so canceling a drag leaves them untouched.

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

## Interactive material

[`FusionField`](https://fantasy194.github.io/morphic/#/components/FusionPair/interactive) defaults to a center distance range of 34–215 model units. Set `minDistance={0}` to allow full overlap, as in the playground. When one disk contains the other, the pair has a single grip. Pull it in either direction to separate the disks. Drag either disk to change the distance. Use Arrow keys for two units, Shift with an arrow for ten, or Home and End for the bounds. Escape and pointer cancellation request the starting value. Supply `value` and `onValueChange` to share the accepted distance with a `Slider`. Use `defaultValue` for local state.

`renderer="geometry"` uses the same analytic bridge as `FusionPair`. The filter renderer applies an alpha threshold to the disks. Grips and readouts stay outside the filter. An optional child function receives the animated distance, disk overlap (`none`, `partial` or `full`) and neck width. The width is null for detached or fully contained disks and in filter mode. The example in the playground uses this readout for its caption.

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

The SVG filter renderer is separate. Apply it only to bounded background shapes or a mask. Keep text, icons, focus marks and interactive elements outside.
