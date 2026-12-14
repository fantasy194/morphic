# Architecture

Morphic v0.2 ships an ESM library, a browser playground and the original eight-interaction HTML demo. The package does not import the site. The original file stays usable from disk.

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

`SharedLayout` scopes a map to a React subtree. Outgoing layout-effect cleanup measures the current visual rectangle and velocity. A new element with the same ID in the same commit consumes that snapshot. Unused snapshots expire in a microtask. The incoming element normally animates translation and scale to the new bounds. Stable keys preserve number place values. Keying a `Stagger` subtree starts a fresh entrance.

## Modules

- `src/core/` contains geometry, integration and scheduling. `src/motion.tsx` owns the React adapter.
- `src/layout.tsx`, `src/selection.tsx` and `src/rolling-number.tsx` cover handoff, stagger, selections and formatted numbers.
- `src/liquid.tsx` and `src/overlays.tsx` contain SVG controls, loading and progress, menus, dialogs, popovers and selection popups.
- `src/controls.tsx` supplies the remaining forms and action controls.
- `site/` hosts the Vite application. It uses public package imports aliased to source during development. The production site includes no test fixtures. `site/recipes/` contains the playlist composition.
- `site/catalog.json`, `site/examples/`, the guides and emitted declarations generate the live reference, Markdown, `llms.txt` and `llms-full.txt`. The website uses a relative base so the same build can run under the repository's Pages path.

## Boundaries

Shared elements target a single React commit with stable, unscaled ancestors. An ancestor that clips its children clips the traveling visual. Put custom transforms on a child. Portal themes belong on `html` or `body`. The radial menu switches to a list for more than four actions. Screen-reader announcements for frequently changing numbers are opt-in through the surrounding live region.
