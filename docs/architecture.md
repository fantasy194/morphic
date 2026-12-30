# Architecture

Morphic ships an ESM library, a browser playground and the original eight-interaction HTML demo. The package does not import the site. The original file stays usable from disk.

## Entrypoints

| Import | Responsibilities |
| --- | --- |
| `@fantasy194/morphic` | React components, context and hooks. A client entry point for React Server Components. |
| `@fantasy194/morphic/core` | Pure geometry, spring integration and a shared browser frame scheduler. Importing the module requires no DOM or React. |
| `@fantasy194/morphic/styles.css` | One CSS file with inherited `--mp-*` tokens and component classes. |
| `@fantasy194/morphic/tailwind.css` | Optional Tailwind v4 theme input for host utilities. |

TypeScript writes ESM and declarations to `dist/`. React and React DOM are peers. The browser and editable-source formats share the implementation used by the package. The original HTML and `/core` stay independent of React, Base UI and the utility compiler.

## Dependency direction

| Layer | Owns | Can use |
| --- | --- | --- |
| `src/core` | Two-disk fillets, spring integration and frame scheduling | Core only |
| `src/lib` | Geometry adapters and the scoped class merger | Core |
| `src/hooks` | Form state, measurement, range state and portal inheritance | Library helpers and core |
| `src/motion` | MotionProvider, spring hooks, handoff, pressure and feedback | Hooks and lower layers |
| `src/primitives` | Shared material, Icon, density, MorphicProvider and input paint | Motion, hooks and lower layers |
| `src/components/ui` | React controls and their Base UI adapters | Primitives and all lower layers |
| `src/components/data` | Table, chart and timeline | UI and all lower layers |
| `src/index.ts` | Supported names and types | The library layers above |

Import neighboring modules directly. Importing the public barrel from a component would pull the rest of the library into a source install. `npm run check:architecture` checks edges, the core dependency boundary, CSS literals and catalog files. After `npm run build:lib`, add `-- --compiled` to check all referenced utilities and host style isolation. The same gate runs during `npm test`.

## Styling and composition

Each component owns its native behavior or Base UI primitive, including its accessible name. Use CVA for finite variants such as Button intent and size. Compose `className` with `cn`, built from clsx and tailwind-merge scoped to `mp:`. Expose stable `data-slot` names and typed `classNames` for distinct popup parts where needed. Geometric values, velocities, live measurements, pointer handling and stateful focus paint remain component code.

A plain `Input` owns a single editable element. `InputGroup` places measured adornments around that same editor. `InputGroupInput` delegates editing to Input and `InputGroupButton` reuses Button. The native `size` number is independent of density. When a component does not specify its density, `MorphicProvider` supplies one. The provider also combines palette, mode and inherited motion. It is optional and has a real DOM scope. Clocks, portal settings and controlled values remain independent of that wrapper.

`src/styles.css` establishes layer order. `src/styles/utilities.css` scans library source, examples and recipes with a four-pixel spacing unit and no preflight. The site shell has its own `site:` namespace. The `components.mp-utilities` layer supplies layout and text. `components.mp-material` owns state, forced colors and contour rules. Host utilities follow the components layer. The distribution build also isolates Tailwind's internal property names. `src/styles/tailwind.css` maps semantic names to the local CSS variables. The opt-in `shadcn` palette reads the host's semantic colors, whereas the optional Tailwind input exposes Morphic roles to host classes.

## Editable source distribution

The [registry](registry.md) and installed ESM share `src/index.ts`. The generator traces the import closure for each entry, rewrites example imports, checks unresolved files and emits shared targets under the host UI alias. Common source is editable. All styled entries share the compiled sheet so a consumer can install incrementally without depending on its Tailwind scanner. This keeps each component's TypeScript closure small but includes styling for the full library. Snapshot metadata and the read-only audit distinguish local edits from mixed installations.

The [maintenance workflow](rsi.md) is local tooling. No issue, telemetry, agent or CI code ships in the ESM, Registry component runtime or browser bundle.

### Browser files

`npm run build:cdn` builds three files for versioned GitHub URLs. `cdn/morphic.js` contains the public React entry, Base UI and the icons listed by `iconNames`. Font files are supplied separately by the host. The import map supplies React and React DOM, including the JSX runtime. `cdn/morphic.css` follows the same stylesheet import order as the package. `cdn/core.js` is a standalone ES module. The site serves [the browser example](cdn.html) verbatim and its guide imports that same file as text. Only the example requests CDN resources.

## Why Base UI

Unstyled primitives provide focus management, form integration, popup positioning, keyboard navigation and ARIA relationships. That leaves Morphic in control of the moving visual. The cost is a React-specific adapter and peer dependencies. Keeping the geometry and scheduler separate gives non-React experiments a reusable entry point. The original HTML continues to need no build step.

## Motion pipeline

1. A native or Base UI event reports an intent. Controlled components read the next semantic state back from props. Form controls coordinate native reset behavior in `src/hooks/form-state.ts`.
2. `MotionProvider` merges the nearest configuration and the live OS motion preference. Reduced motion wins. Initial server markup exposes the final semantic value.
3. `createSpring` retains position and velocity on retarget. `stepSpring` integrates a unit-mass damped spring analytically for underdamped, critical and overdamped cases. The shared `onFrame` subscription ends when there is no work.
4. The renderer moves a visual surface, writes a path or rolls digits. Foreground labels and hit targets stay outside the fusion filter.

For two disks with radii `a` and `b` and fillet radius `r`, the fillet center lies at the intersection of circles of radii `a+r` and `b+r`. Projecting that center back onto each disk gives the tangent points. If the height of the intersection above the centerline is `h`, the neck width is `2(h-r)`. The upper break distance is `sqrt(a²+2ar) + sqrt(b²+2br)`. Containment and nonpositive necks return no bridge. Draw the two disks and bridge with the same fill.

`surface-travel.ts` integrates position, size and expansion as separate spring values. The surface expands, travels and contracts. A second choice can redirect it while it is moving. `RadioGroup segmented`, `GooeyTabs` and `Switch` render from this state with fixed targets. `SharedElement` uses the same calculation for cross-container movement, including the active option in `Select` and the cover in the playlist.

Compact `Switch`, `RadioGroup` and `SegmentedControl` retain the same accepted value and native form behavior as their default sizes. A size change must keep the thumb or selection aligned with its target without implying a new choice. `RadioGroup` supports the compact size in both ordinary and segmented presentations.

`SharedLayout` scopes a map to a React subtree. Outgoing layout-effect cleanup records the current visual rectangle and the running motion state. A new element with the same ID in the same commit consumes that snapshot. Unused snapshots expire in a microtask. The destination applies translation and scale at the top left and clears the transform on rest or reduced motion. Stable keys preserve number place values. Keying a `Stagger` subtree starts a fresh entrance.

`superellipse.ts` approximates a Lamé quadrant with cubic Bézier segments and computes its outward normal. `selection-outline.ts` gives the track and the SVG highlight the same profile. The inner path follows the normal by the measured padding, with a convex fallback for offsets that would fold. Short end labels limit the horizontal radii of both paths. A resize or a change to the global exponent updates the track. CSS surfaces use `superellipse(log2(n))` via `cornerStyle` and fall back to a scaled radius when needed.

## Surfaces and input

`FusionPair` draws the two disks and their true tangent arcs. `FilletPaint` draws the connecting path under the solid disks. Only a chord with too little coverage gets extra paint inside its own disk. `JointPaint` applies the Filter Chips blur and alpha transfer to that one path in a bounded SVG filter. The outer shoulders never enter the filter. Containment leaves one disk. Disconnected disks need no filter. A slider that reaches its maximum brings both centers together, then shrinks the shared disk from radius 22 to 17. The 44px target can still start a new drag.

`Select` uses Base UI for the combobox, options, positioning and native form control. The trigger's trailing disk is the origin of the list. One spring drives its changing outline, row reveal and chevron rotation. The outer tangent follows the circular corner of the sheet. The inner return starts at the minimum of the visible trigger neck. It touches the leading corner as the sheet grows and becomes a semicircle once the straight edge reaches it. The free corners adopt the shared exponent. The paint mirrors when the positioner flips above the field. A shared highlight follows the active option. Only the chosen value receives a check. On close, the retained list finishes returning to the field before its positioner hides. Reopening retargets the same spring. System reduced motion skips the trip in either direction.

A notification uses two expanding end caps. Its circular fillet grows in radius as the notification unfolds, approaching a straight edge when the message is fully visible. A new title, description or event key restarts the timer and excites a damped spring. Delayed samples deform the two sides of the capsule while the caps and focus target stay fixed. Up to three arrivals can overlap. The optional SVG field beneath it consumes the same impulse ages. A drop target samples this response after confirmed attachment. In a composer, the outline follows the exposed part of the send disk. The arc switches from minor to major as its two tangencies pass the center.

## Inputs and structured data

The editor's native element handles typing, selection, validity and composition. `src/components/ui/input/input.tsx` owns a single `Input` and optional clear, validation, action and filter targets. The geometry changes without rotating through different editor implementations. A joining end can transition to circular arcs inside `superellipsePath`. The other end keeps the provider exponent. The filter popover shares Select panel geometry. `LiquidInput`, `FluidSearch` and `AdaptiveValidation` translate earlier props into this same editor.

The inline action row and the liquid field material share one pair of scale factors, origin and transition. This keeps the clear icon, button and trailing disk concentric even on a wide search field. Only the material mirrors in RTL. A pressed action keeps its original hit area available while it moves, so a stationary pointer still releases over the button. Dragging away cancels the native click. The editor and its caret keep their layout coordinates. A wrapped action row uses its own layout.

`Input density="compact"` sets a 32px field and scales its action and material geometry. Its native numeric `size` attribute remains independent of density. The default field remains 48px tall.

`src/components/ui/composer/composer.tsx` exposes `Composer` for sendable text. `composer-implementation.tsx` coordinates optional suggestions with `composer-core.tsx`, which owns the textarea and sending. `src/components/ui/liquid-tokens.tsx` and `src/components/ui/filter-chips.tsx` share same-line measurement and paint in `src/primitives/adjacent-material.tsx`. The tag editor accepts a string array. The filter group selects existing choices or removes applied conditions. `src/components/ui/magnetic-stepper.tsx` separates an unfinished text draft from the numeric value.

`src/motion/height-spring.ts` starts at the measured height. A later line wrap, deletion or width change retargets the existing spring. The composer uses one height for the native editable viewport, SVG profile and button alignment. The token field measures an unconstrained row inside its moving viewport. Neither mechanism applies a transform to editable text.

`src/motion/feedback.ts` maps a local Space or Enter press to a transient visual state. Blur and key release clear it. `src/styles/feedback.css` and the component styles interpret the inherited feedback token. Native interactive elements retain the operation. Paint is distinct from the content and hit rectangle, including for Button. `src/hooks/portal-settings.ts` follows the trigger’s color scheme, palette roles, focus and feedback tokens while an overlay is open.

`src/styles/focus.css` styles the focused target without document-wide resets. Actions use `:focus-visible`. Native editors use `:focus` so a pointer insertion also has a visible cue. `src/primitives/field-focus.tsx` masks the union of the material once for tint. A second mask supplies the forced-colors contour. `src/components/ui/selection.tsx` measures the track and options together. It derives a second inward offset for the neutral contact face from the same superellipse normals as the selected path. The moving highlight remains a single continuous surface.

`src/components/data/table/table-model.ts` indexes IDs and scalar values and derives the visible view. The order is search, filters and alternative counts, sort, optional grouping, then pagination. Pagination counts records. The table renders one `tbody` per visible group, so the group header and its records stay related. The header checkbox works on expanded records on that page. Selected IDs survive page and filter changes. Unknown IDs never reach an action.

`src/components/data/table/table.tsx` composes internal column and selection controllers with public parts. Drag position and pending insertions live in `src/components/data/table/table-columns.tsx`. Selected-row rails and the batch dock live in `src/components/data/table/table-selection.tsx`. `src/components/data/table/table-cell.tsx` submits edits. `src/components/data/table/table-drafts.ts` retains just the open sessions by row and column ID across view changes, including pending saves. Each editor subscribes to its own session. Removing an ID releases the session. `Input` provides search and facets, `RadioGroup` switches presets, `FilterChips` retains exiting paint for applied conditions, and `Menu` serves row commands. `src/components/data/table/table-parts.tsx` covers pagination and progress. A view and selection can each be controlled separately. Use immutable data and stable IDs. The host owns row updates, errors and persistence.

The column controls share `useHeightSpring` with multiline fields. `src/lib/geometry/menu-geometry.ts` joins the measured action and menu with curves tangent to their boundaries. Editing, selection and row focus retain separate visual targets.

`src/styles/tokens.css` computes `--mp-floating-outline` at the surface using the nearest `--mp-floating-border` override or a mix of the local accent and floating fill. `usePortalSettings` carries the source roles and writing direction. It observes ancestors and query containers only while the popup is open. It reads again on viewport and preference changes and coalesces simultaneous updates into one frame. A dialog, calendar popup, tooltip, detached menu, token suggestion list or notification uses a CSS border or its SVG equivalent. `src/lib/geometry/popover-contour.ts` traces the trigger and growing body in the same coordinate system. Row and radial menus mask their overlapping shapes. Choice sheets share tangent points with their source and leave the neck open when placement flips.

`Input` controls the pending flag and the native input owns edits. `src/primitives/input-glide.tsx` paints the changing boundary on the material layer. A spring first closes the gap to the end action. Only the crest coordinates and the two sources illuminating the fixed dot grid update on subsequent frames. The wave unsubscribes when the field is off screen, its context is inactive, motion is reduced or the host pauses it. An attached filter panel takes priority over the wave.

### Calendar

`src/components/ui/calendar/calendar-model.ts` validates local dates and wall-clock values. UTC arithmetic on date labels avoids a day shift across daylight saving boundaries. The host decides how those labels map to instants. `src/components/ui/calendar/calendar.tsx` holds the accepted selection separately from a panel session. A cancelled selection, a refused controlled change or a disabled date inside an interval cannot write new form values. Only a complete accepted value can contribute form entries.

One editor handles the inline calendar, the expanding pill and the Base UI popover. `src/components/ui/calendar/calendar-time.tsx` keeps incomplete clock segments editable. `src/components/ui/calendar/calendar-grid.tsx` owns the roving date, keyboard preview, month and year views. `src/components/ui/calendar/calendar-paint.tsx` draws the unfolding marks, the month-to-year transition and connections between adjacent dates. Paint is separate from the grid buttons and accessible labels. The visible grid and annual dots use the same week origin and date slots. Month paging translates only the date numerals. During the year transition, one spring controls both layers. The dots and numerals occupy different portions of its progress, so reversing the animation cannot leave both visible. The popover chooses its collision side at the full panel size before revealing the surface.

### Workspaces and feedback

`Select` and `MorphingPopover` use `src/hooks/sheet-width.ts` to match a floating panel to its trigger. Read the starting width on open. During resize, coalesce measurements and defer writes so that the positioner's observer finishes first. A transformed ancestor may change visual size without a layout resize. Measure through that transition, then stop sampling once the width settles. A positive popover gap uses a detached floating surface. With a zero gap, the panel keeps its join when it flips. A Select with asynchronous results applies the latest available height on the next frame. This keeps a side flip from resizing its own positioner inside the same observer callback.

For a side popover, Base UI chooses the physical left or right edge, shifts the panel vertically and supplies the remaining width. When both sides have less than 128px for the heading and close button, the panel can switch to the vertical axis if at least 96px is available there. Measure that space from the trigger to avoid a feedback loop as the panel wraps. The outline follows the resolved edge, including placement changes that do not resize either box. `popoverFrame` starts at the facing edge, maps the trigger and surface into one drawing orientation, then maps the outline and cutout back together. Horizontal placement swaps both dimensions and corner radii. The panel contents always stay upright.

`SectionHeader` is a public layout primitive. Its list and workspace examples compose it with `Surface` and `RollingNumber`. Older links still resolve to those examples. `ScrollArea` owns a native viewport, while `ScrollEdges` can observe a viewport supplied by the host. Three overlapping masks progressively blur the scrolled edge. A surface-colored gradient remains available without backdrop filtering. The viewport and the frame outline are clipped separately on engines with superellipse support so their clip cannot flatten the masks. Theme and style changes refresh the backing color independently of scroll events. Forced colors use a system line. The opt-in `bordered` frame on ScrollArea and SplitPane follows the motion provider’s curvature. `SplitPane` keeps the accepted proportion separate from drag previews and the spring for closing a detail pane. `ContentTransition` indicates the accepted change of view while keeping children in place.

`ActivityProvider` combines ancestor flags. `usePageActivity` subscribes to document visibility through one shared listener. Inactive retained tab panels and a closed secondary pane deactivate their children. `RefreshControl` and `LoadingIndicator` combine that signal with their explicit flags. Applications manage requests, timers, cancellation, caches and retry decisions. `ErrorState` locks a retry while its promise is pending and leaves recovery to the owner.

`SourceToast` accepts one message or an `items` list. Each notification in a list has an independent ID and returns to the same source on dismissal. `ToastViewport` uses the same message contract when no persistent source is available. The renderers share timing and announcement logic through `src/components/ui/toast/toast-shared.tsx`. Pass one list to one renderer. The optional `createToastStore` supplies a bounded queue for callers outside React. Each instance has its own subscriptions and retains a stable snapshot between changes. Create a separate store per workspace or server request.

Calendar, dialog and popover bodies observe the natural size of an inner element. `useIntrinsicHeight` writes the outer height on the shared animation frame. Keyboard focus can reveal newly inserted controls immediately. The content and hit targets stay at their native scale.

`MorphicTable manual` consumes one supplied page and counts. Local view derivation stays available for complete data sets. `getRowActivationProps` shares pointer and keyboard rules with native tables. `src/components/data/chart/chart-model.ts` lays out equally spaced series, including independent positive and negative stacks. `MorphicChart` keeps inspection and drag previews separate from the accepted point and range, and exposes a data table. `src/components/data/chart/chart-axis.ts` measures rendered labels before thinning ticks. `MorphicTimeline` retains event identity by ID and animates only the changing rows. The project activity recipe joins the calendar, chart and timeline using local date keys.

## Building the site with the library

The four main destinations are Playground, Components, Showcase and Docs. Input and Data are collections inside the [component directory](https://fantasy194.github.io/morphic/#/components). Existing `#/inputs` and `#/data` links also resolve there. The directory, sidebar and mobile picker use the same catalogue. Adding a family leaves the top-level navigation unchanged. `site/catalog.json` binds each runnable example to its component and optional example key. `site/component-index.ts` resolves new paths such as `#/components/Button/magnetic` and older paths such as `#/components/MagneticButton`. `scripts/docs.mjs` verifies that examples import the documented components, builds one page per family and emits the source declarations used by both the API view and Markdown. Old Markdown links resolve to the entire family.

The shell uses `Navigation`, `Link` and `Button iconLabel`. The `startIcon` and `endIcon` slots let a back link or a wide heading keep hover and pressure on its glyph. The directory uses `Input clearable`, `Select` and `Surface`. `FusionField` contains the two-disk interaction. `Slider` handles material parameters. `RadioGroup segmented` selects one renderer or one example. `CodeBlock` composes `CopyButton` and `Button`.

`site/demo.tsx` loads a live example by catalogue name. The directory reads only metadata. The reference and studio request the corresponding TSX text independently when its code pane is visible. A late or failed source request cannot replace a newer tab or reset an edited preview. The production build groups frequently shared dependencies so opening an example does not require dozens of small control chunks. The library and Registry files are independent of these site chunks.

A control with a standard border retains its CSS layout throughout hydration. Once its contour is available, SVG paints the edge once at the requested CSS width, including fractional scales. Circles and pills use a percentage radius without measuring. Curved panels and button faces use the same superellipse path as the input surfaces. Forced colors retain native borders.

The site and guide examples consume the public component exports. The sidebar and icon grid use `ScrollArea` with keyboard focus on their own links and choices. FieldLabel links to Input by ID and names a Checkbox group through `aria-labelledby`. Native inputs, buttons and links inside library primitives preserve browser semantics. The site composition test checks this boundary before release.

`src/styles/palettes.css` defines named palettes with paired `light-dark()` values. Mode sets `color-scheme`, so a child can override either attribute. `site/index.html` restores preferences before first paint. `site/appearance.tsx` composes `MorphingPopover`, `RadioGroup segmented`, `Button` and `CopyButton`. The palette picker uses the popover's centered alignment to leave room for both shoulders of the join. Other popovers keep end alignment by default. Portaled menus, selects and popovers use viewport positioning so a closing panel can’t stretch the page on resize. The site owns preference storage and the page reveal. A new choice replaces an in-flight transition. Motion reduction, forced colors and missing transition support select the final theme immediately.

Each palette stores the two arguments of each role together, for example `--mp-panel-pair`. Resolving `light-dark(var(--mp-panel-pair))` at the point of use lets a nested theme change modes even after CSS minification. A literal pair can be precomputed on the outer container by the consumer's CSS build. The production check compares actual colors inside a nested theme with those of the same palette at the root.

Keep site-only decisions such as routes, translated descriptions, task records, page spacing and the replay sequence in `site/`. Share controls through the package. The checks in `site/checks/` intentionally exercise low-level markup, unusual containers and refused updates.

## Modules

- `src/core/` contains geometry, integration and scheduling. `src/motion/provider.tsx` owns the React adapter.
- `src/motion/surface-travel.ts` defines the shared travel phases. `src/motion/use-surface-travel.ts` adapts them to local controls. `src/motion/impulse.tsx` handles transient arrival feedback.
- `src/motion/layout.tsx`, `src/components/ui/selection.tsx` and `src/components/ui/rolling-number.tsx` cover handoff, stagger, selections and formatted numbers.
- `src/components/ui/button.tsx` owns Button and its icon and magnetic options. `src/hooks/intrinsic-size.ts` measures label changes, animates both dimensions and releases sizing to CSS. `TextTransition` delegates sizing to its enclosing Button so only one pair of springs owns the bounds. The magnetic offset is shared by content and material.
- `src/primitives/icon.tsx` defines the finite Lucide icon set and its accessibility contract. Charts, the mark, filters, joins and animated geometry keep their own renderers. The website serves Manrope and Noto Sans SC locally. Font role variables also follow portalled surfaces.
- `src/components/ui/selection.tsx` owns radio groups and tabs. Changing `segmented` keeps the same native form input and focused option. `src/primitives/checkbox-core.tsx` shares the accepted state and glyph with native table selection. `src/hooks/range-state.ts` provides one value and reset contract for both `Slider` surfaces.
- `src/components/ui/liquid.tsx` holds SVG interactions and loading. `src/components/ui/menu.tsx` shares commands and opening state between quick and contextual menus. `src/components/ui/overlays.tsx` provides dialogs and popovers.
- `src/primitives/fusion.tsx` and `src/primitives/joint-paint.tsx` isolate disk geometry and local softness. `src/components/ui/select/select.tsx` and `src/primitives/choice-surface.tsx` handle single selection and its shape.
- `src/components/ui/composer/composer-implementation.tsx` manages the draft and optional suggestions. `src/components/ui/composer/composer-core.tsx` owns the textarea, composition events and send action. `src/components/ui/filter-chips.tsx` and `src/components/ui/toast/source-toast.tsx` implement filter and notification behavior.
- `src/components/ui/input/input.tsx` keeps editing, input actions and the optional filter panel on one measured surface.
- `site/` hosts the Vite application. It uses public package imports aliased to source during development. The production site includes no test fixtures. `site/recipes/` contains the playlist and project task compositions.
- `site/catalog.json`, `site/examples/`, the guides and emitted declarations generate the live reference, Markdown, `llms.txt` and `llms-full.txt`. The website uses a relative base so the same build can run under the repository's Pages path.

## Boundaries

Shared elements target a single React commit with stable, unscaled ancestors. An ancestor that clips its children clips the traveling visual. Put custom transforms on a child. Give a region its own `MorphicProvider`. Portaled controls copy resolved source roles and direction, including local overrides. The radial menu switches to a list for more than four actions or insufficient space. Screen-reader announcements for frequently changing numbers are opt-in through the surrounding live region.
