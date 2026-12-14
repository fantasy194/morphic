# Architecture

Morphic ships an ESM library, a browser playground and the original eight-interaction HTML demo. The package does not import the site. The original file stays usable from disk.

## Entrypoints

| Import | Responsibilities |
| --- | --- |
| `@fantasy194/morphic` | React components, context and hooks. A client entry point for React Server Components. |
| `@fantasy194/morphic/core` | Pure geometry, spring integration and a shared browser frame scheduler. Importing the module requires no DOM or React. |
| `@fantasy194/morphic/styles.css` | One CSS file with inherited `--mp-*` tokens and component classes. |

The TypeScript compiler writes JavaScript modules and declarations to `dist/`. A small build script resolves the local stylesheet imports in order. The package lists React and React DOM as peers to avoid a second copy in a host. It depends on `@base-ui/react` for controls with complex semantics. The core subpath has no runtime imports outside the core, though the package manifest still lists the React dependencies.

## Why Base UI

Unstyled primitives provide focus management, form integration, popup positioning, keyboard navigation and ARIA relationships. That leaves Morphic in control of the moving visual. The cost is a React-specific adapter and peer dependencies. Keeping the geometry and scheduler separate gives non-React experiments a reusable entry point. The original HTML continues to need no build step.

## Motion pipeline

1. A native or Base UI event reports an intent. Controlled components read the next semantic state back from props. Form controls coordinate native reset behavior in `src/form-state.ts`.
2. `MotionProvider` merges the nearest configuration and the live OS motion preference. Reduced motion wins. Initial server markup exposes the final semantic value.
3. `createSpring` retains position and velocity on retarget. `stepSpring` integrates a unit-mass damped spring analytically for underdamped, critical and overdamped cases. The shared `onFrame` subscription ends when there is no work.
4. The renderer moves a visual surface, writes a path or rolls digits. Foreground labels and hit targets stay outside the fusion filter.

For two disks with radii `a` and `b` and fillet radius `r`, the fillet center lies at the intersection of circles of radii `a+r` and `b+r`. Projecting that center back onto each disk gives the tangent points. If the height of the intersection above the centerline is `h`, the neck width is `2(h-r)`. The upper break distance is `sqrt(a²+2ar) + sqrt(b²+2br)`. Containment and nonpositive necks return no bridge. Draw the two disks and bridge with the same fill.

`surface-travel.ts` integrates position, size and expansion as separate spring values. The surface expands, travels and contracts. A second choice can redirect it while it is moving. `SegmentedControl`, `GooeyTabs` and `Switch` render from this state with fixed targets. `SharedElement` uses the same calculation for cross-container movement, including the active option in `Select` and the cover in the playlist.

`SharedLayout` scopes a map to a React subtree. Outgoing layout-effect cleanup records the current visual rectangle and the running motion state. A new element with the same ID in the same commit consumes that snapshot. Unused snapshots expire in a microtask. The destination applies translation and scale at the top left and clears the transform on rest or reduced motion. Stable keys preserve number place values. Keying a `Stagger` subtree starts a fresh entrance.

`superellipse.ts` approximates a Lamé quadrant with cubic Bézier segments and computes its outward normal. `selection-outline.ts` gives the track and the SVG highlight the same profile. The inner path follows the normal by the measured padding, with a convex fallback for offsets that would fold. Short end labels limit the horizontal radii of both paths. A resize or a change to the global exponent updates the track. CSS surfaces use `superellipse(log2(n))` via `cornerStyle` and fall back to a scaled radius when needed.

## Surfaces and input

`FusionPair` draws the two disks and their true tangent arcs. `FilletPaint` draws the connecting path under the solid disks. Only a chord with too little coverage gets extra paint inside its own disk. `JointPaint` applies the Filter Chips blur and alpha transfer to that one path in a bounded SVG filter. The outer shoulders never enter the filter. Containment leaves one disk. Disconnected disks need no filter. A slider that reaches its maximum brings both centers together, then shrinks the shared disk from radius 22 to 17. The 44px target can still start a new drag.

`Select` uses Base UI for the combobox, options, positioning and native form control. The trigger's trailing disk is the origin of the list. One spring drives its changing outline, row reveal and chevron rotation. The outer tangent follows the circular corner of the sheet. The inner return starts at the minimum of the visible trigger neck. It touches the leading corner as the sheet grows and becomes a semicircle once the straight edge reaches it. The free corners adopt the shared exponent. The paint mirrors when the positioner flips above the field. A shared highlight follows the active option. Only the chosen value receives a check. On close, the retained list finishes returning to the field before its positioner hides. Reopening retargets the same spring. System reduced motion skips the trip in either direction.

A notification uses two expanding end caps. Its circular fillet grows in radius as the notification unfolds, approaching a straight edge when the message is fully visible. A new title, description or event key restarts the timer and excites a damped spring. Delayed samples deform the two sides of the capsule while the caps and focus target stay fixed. Up to three arrivals can overlap. The optional SVG field beneath it consumes the same impulse ages. A drop target samples this response after confirmed attachment. In a composer, the outline follows the exposed part of the send disk. The arc switches from minor to major as its two tangencies pass the center.

## Modules

- `src/core/` contains geometry, integration and scheduling. `src/motion.tsx` owns the React adapter.
- `src/surface-travel.ts` defines the shared travel phases. `src/use-surface-travel.ts` adapts them to local controls. `src/impulse.tsx` handles transient arrival feedback.
- `src/layout.tsx`, `src/selection.tsx` and `src/rolling-number.tsx` cover handoff, stagger, selections and formatted numbers.
- `src/liquid.tsx` and `src/overlays.tsx` contain SVG controls, loading and progress, menus, dialogs and popovers.
- `src/fusion.tsx` and `src/joint-paint.tsx` isolate disk geometry and local softness. `src/select.tsx` and `src/select-surface.tsx` handle single selection and its shape.
- `src/composer.tsx`, `src/filter-chips.tsx` and `src/source-toast.tsx` implement the input, filter and notification patterns.
- `src/controls.tsx` supplies the remaining forms and action controls.
- `site/` hosts the Vite application. It uses public package imports aliased to source during development. The production site includes no test fixtures. `site/recipes/` contains the playlist composition.
- `site/catalog.json`, `site/examples/`, the guides and emitted declarations generate the live reference, Markdown, `llms.txt` and `llms-full.txt`. The website uses a relative base so the same build can run under the repository's Pages path.

## Boundaries

Shared elements target a single React commit with stable, unscaled ancestors. An ancestor that clips its children clips the traveling visual. Put custom transforms on a child. Portal themes belong on `html` or `body`. The radial menu switches to a list for more than four actions or insufficient space. Screen-reader announcements for frequently changing numbers are opt-in through the surrounding live region.
