# Maintainer handoff

## v0.12.1

- Distribute this patch through the annotated GitHub tag, Pages, jsDelivr and the editable registry. The default command in both the guide and the studio uses npm to install that Git tag. Only advertise a registry package after verifying it is available.

- Compare each table heading with its displayed value, the caret and the retained draft after rejection. Include right-to-left layouts and long values on a narrow screen.
- Inspect ScrollArea after a slight nudge, mid-scroll and at rest. Both sticky slots should meet their local surface, and the keyboard ring should surround the whole frame. Use the same ScrollEdges implementation for native viewports.
- Compare Input and Composer against the round and compact buttons, chips and panel contours at fractional display scales. Keep only one painted outline and honor explicit border overrides.

## v0.12.0

- Review every changed element against [why Morphic exists](https://github.com/fantasy194/morphic/blob/main/AGENTS.md#why-morphic-exists). In the Studio and component examples, changing language keeps the editor mounted. Explicit example reset restores the initial state. Switching to private turns collaboration off until the owner enables it again.
- Keep the scroll cue above the footer and below the header. The visible edge is a single material contour across the input, tokens, composer, split view and scrolling frame. Check the plain CSS fallback before hydration and in forced colors.

- Start in `#/showcase/studio`. Edit the playlist, then switch palette, density and motion. The native editor must keep the user's draft. Open its Select to compare portal and source colors. Inspect **Install** on a component page for source dependencies and an example with local imports.
- Keep npm, the annotated Git tag, the browser bundle and Pages at one version. Verify the registry integrity against the reviewed tarball and load the actual tagged CDN files.
- The component directory groups 108 examples under 48 entries. The former SectionHeader examples now live at `#/components/Surface/heading` and `#/components/Surface/workspace`. Keep both earlier deep links, the Markdown alias and the public exports.
- Check cleared inputs, tokens and suggestion chips at fractional device scales. Use one visible outline. Keep the active keyboard indicator independent. Scroll a list in either direction to check sticky controls and fading edge cues.
- Run the [architecture checks](architecture.md) and [local RSI checks](rsi.md). Compare fresh evidence before accepting an improvement. Never promote a fixture, generated title or local approval record to a remote authorization.

## v0.11.0

- In `#/components/MorphingPopover/side`, open search toward each side. Compare the joined edge against the 8px gap and resize the window during use. Preserve the panel's resolved physical side in both the growing surface and its outline.
- Check a wide, filled `Input density="compact" type="search" clearable` at 175% scale. The clear button, icon and trailing disk share hover and press feedback. Keep the native editor stationary, return focus after clearing, and skip scaling with reduced motion.

## v0.10.1

- Compare the running preview and source on `#/components/FieldLabel`. Clicking the required label focuses the project input. Tab and Space toggle the feature checkboxes independently. Reset restores the default feature.
- Use the public components in the shell, recipes, guides and examples. Keep specialized keyboard handling in composite controls, including calendar grids, column reordering and inline editors. Preserve native form submission and focus. The standalone baseline and local test fixtures remain independent.
- Check the compact Select search, Calendar shortcut explanations and table actions with both focus and hover. Dismissing a hint should keep the underlying interaction available. Tab from component search into navigation without an extra stop on its scroll container.
- Closing a radial menu immediately hides its actions from interaction. Paint the merged disks before removing the portal, cancel pending removal on reopen and skip the delay with reduced motion.
- Hold an arriving timeline heading in place under the pressed pointer. Let the native click toggle details, and release the hold on pointer cancellation, blur, removal or reduced motion.

## v0.10.0

- Start at `#/components/Input/loading`. Toggle dots, pause, change the interval, then edit or stop. Enter restarts the local demonstration. Keep application cancellation independent of the loading indicator.
- Try `#/components/Input/compact`, `#/components/Switch/compact` and `#/components/RadioGroup/compact`. Change sizes with normal and reduced motion, preserve the input draft and accepted selection, and check both ordinary and segmented radios. A compact switch uses a 44×32px desktop target and a 44×44px target on touch-capable devices.
- Compare the theme popover, a flipped search sheet and a row menu over a selected row. One continuous solid edge surrounds connected surfaces. Set `--mp-floating-border` at the source to check portal inheritance.
- In the playground, press Home on either distance control, then pull the single grip left and right. Both renderers reach 0px. Existing `FusionField` consumers default to 34px.
- Switch between Surface and Link on the component page. Leave space inside the scrollport for the spring's overshoot. Keep keyboard focus at the target while the selection travels underneath the labels.

## v0.9.0

- Rapidly reverse Calendar between the year dots and day numerals, page across months and reopen all six pill examples. The inline example stays visible. Keep the fixed hit targets and data graphics.
- Compare `#/components/SourceToast` and `#/components/SourceToast/single`. Add several reminders. Undoing a reminder changes the local list. Dismissing a notification leaves the reminder intact. The old Toast and ToastViewport links select examples in the same family.
- In Chinese and English, compare `#/components/Badge`, `#/components/ContentTransition/text` and `#/components/Icon`. Change a status mid-flight, check reduced motion and inspect the accessible name. Only the current phrase should be announced.
- Prepend and remove a timeline event with details open. Resize the chart to phone width and verify that marks, tick centers and keyboard inspection still agree. The data table includes observations without visible tick labels.
- Keep Lucide imports in `src/primitives/icon.tsx`. Use the icon set for functional symbols while preserving custom SVG motion, narrative graphics, the mark and chart geometry. The website serves fonts locally, with no font dependency in the package stylesheet. Follow the build and release procedure below.
- Compare Aqua and Cyan in both modes. The solid Button, liquid surface and palette swatch share bright material and dark ink. Small labels and thin marks use a deeper shade in light mode. Check nested palettes in open portals after changing either mode or color.

## v0.8.0

- Start at `#/components/Calendar`. The single-date example unfolds from the selected day. Try the month heading, reverse the change, then test the other six examples. `#/components/Calendar/quick` opens a preset menu with a custom date-time range and second precision. The popup, inline view and expanding pill share a value model. Keep dates local and supply a clock for deterministic server output.
- On `#/components/data` change the activity range, cancel it, then apply it. Inspect a bar by keyboard and press Enter to change the event list. The task table above remains independent. `site/recipes/Activity.tsx` and `activity.css` are included in the generated data guide.
- Check `#/components/Select/multiple` and `#/components/MorphicTable/manual` for asynchronous data boundaries. The host owns requests, full results, row caches and persistence. `usePageActivity` can pause work in a retained tab, a hidden detail pane or a background document.
- Run `npm run build` to refresh declarations, both LLM files, the browser bundles and the preview site. Run `npm run test:package` against the local contents. Use the same tag for the Git install, browser example, both READMEs and getting started guide. After deployment verify the Pages site and run `npm run check:cdn -- --live --all` against the published files.

## v0.7.2

Keep context-menu shortcuts available from the first paint. A table row is already reachable from the trigger during layout. An explicit `contextTargetRef` may point to a parent whose ref React attaches later in the same commit. Resolve that target in a microtask and cancel pending registration on cleanup. Keep native context menus working on nested form controls.

## v0.7.1

- Compare a row menu over selected tasks and on an identical background. Test both opening directions with the pointer on and off the button. The joint and button center should remain free of shadow. Check the disconnected row context action separately.
- Keep the Git installation command and all three jsDelivr URLs pinned to the release tag. Update both READMEs, `docs/getting-started.md` and `docs/cdn.html`. The latter supplies the runnable example, the download and the guide's code block.
- Run `npm run build` and `npm run check:cdn` before tagging. Commit all three `cdn/` files with the generated guides and notices. After GitHub Pages deploys, run `npm run check:cdn -- --live`. Treat each published tag as immutable. Keep `"private": true` in package.json to prevent accidental publication to npm.

## v0.7.0

- Start with the [value and commit rule](design-language.md#component-boundaries). Each of the 32 directory entries can have several runnable examples. `site/catalog.json` assigns the group to the root. Give a variant a `family`, `exampleKey`, bilingual example label and, where needed, a `component` for its real import. Keep older slugs and imports usable.
- Exercise `#/components/Input/endAction` with both switches. A partially edited draft stays in the same native input. Clear returns focus. The filter button has its own focus and popover. Check 320px, RTL, forced colors and a local `MotionProvider` at exponents 2 and 5.
- Click Bookmark twice in quick succession. The width reverses from the current frame. The magnetic example moves the surface and content by the same distance and keeps the native button stationary. Check the leading chevron on both collection pages.
- Test range changes with a non-divisible step. The original `LiquidSlider` now follows the native range's valid steps. A maximum of 10 with a minimum of 0 and a step of 3 has an effective endpoint of 9.
- Run `npm run build` after changing a declaration or example. It generates the API data for the website, the Markdown pages and both tracked LLM indexes. The 46 running examples are shared with the package tests.

## v0.6.0

The header palette and mode controls operate across the entire site. Check the twelve combinations on the stage, tags, selection, inputs and open menus. Keep both `data-mp-palette` and `data-mp-theme` on the HTML root. A local override must work inside an open portal. Verify system mode, direct keyboard activation, interrupted transitions and a 320px viewport after changing the selector.

Review hover, keyboard focus and pressure separately. The active route keeps one line. Title links respond at the icon. A selection’s gray face follows its outer curve. Fields show an even tint and a separate button owns its own focus. Check a prompt halfway through absorption, the edit pencil on a selected row, the menu seam on both sides of the viewport and the column controls while reversing.

The v0.10.0 outline supersedes the earlier panel shadows. Plain buttons in `site/checks/` pair foreground and background colors explicitly to keep the test harness readable under WebKit dark mode.

## v0.5.0

The site uses the public library for navigation, fields, interactive material controls, panels, actions and source viewers. Input and Data live under Components. Use the catalogue to add examples and review both the directory and the detail picker when adding a family. A selected table block has no line through or touching its curved ends. Keep the width of the transparent border so selection never moves a row.

The input and table examples use fictional project work. The public APIs contain no task fields, service URLs or hotel-specific models. Both example families have English and Chinese labels, independent reset controls and the existing motion and theme settings.

The visual feedback of a click belongs to the material. Use the inherited `--mp-feedback` multiplier for the library and the live playground, keeping the document and popup surfaces in sync. The value scales visual pressure, not the data change or a device vibration. A host may refuse the new value.

For keyboard focus, use the visible material. Check the two grips in `FusionField`, the editable body in a separating composer and the trailing mark on a focused row. Scroll the table horizontally and confirm the mark stays visible. Preserve the separate selection cue and the forced-colors fallback. Import the public stylesheet in browser fixtures so those checks exercise the complete component.

Six input patterns keep the text element mounted during shape changes. `MorphicTable` composes the first Morphic Data surface. `MorphicColumn<Row>` and `MorphicGroup` describe the data and groups, respectively. A table uses stable row IDs for selection and a separate controlled or local view. A group crossing a page boundary keeps its total. The select picker has a 36px compact size for dense controls and the previous 48px default.

Keep the first measured height immediate. Subsequent changes use the same spring settings in `ChatComposer`, `AIComposer` and `LiquidTokens`. Verify both soft wrapping and explicit line breaks in the real examples. A multiline join must still be tangent while the height and send action move together.

An open cell editor is keyed by row and column ID. Filtering or paging may hide the draft. Returning to the row restores it without stealing focus. Forget the draft on acceptance, cancellation or removal of its underlying ID.

Keep the task example in `site/recipes/Tasks.tsx` and `tasks.css`. The data guide includes both files at build time. A task edit, a status change and its history are local to that example. The longer-term data components are scoped in the roadmap.

## v0.4.0

Use `MotionProvider superellipse={n}` for rectangular corners, with a default of 3 and a range of 2–5. The playground keeps this preference across material changes and reloads. Reset returns to 3. Check the number field, the renderer control, the composer and Select together. Keep the bounds of hit targets independent of the painted surface.

Existing provider props remain optional. Consumers that construct a complete `MotionSettings` object should add `superellipse: 3` or spread `materialDefaults` before applying their overrides. Keep the brand mark at its fixed fourth-order contour. Circular contact points need their original tangents.

Filter Chips is the reference for joining. Draw one softened bridge behind the solid surfaces. In Geometry, compare distances 91 and 102 at radius 16, then distance 100 at radius 3 to catch thin seams. Select starts its inner return at the visible neck of the trigger. Check both opening directions and reverse the spring while the panel is still expanding.

## v0.3.0

This release expresses five relationships through shape. The [design language](design-language.md) describes how attraction, fusion, separation, derivation and state transfer behave with motion on or off. The playground exposes three material presets and a joint softness control. Component previews can slow their springs independently of the production default.

The 24 examples include `ChatComposer`, `FilterChips`, `SourceToast` and the `FusionPair` SVG building block. The picker in the mobile catalog and the material picker both use the same public `Select` implementation as the interactive example. The moving highlight previews an option. A check stays on the committed value.

The loader's four satellites leave a common center at different times. Its mask needs enough free space to show a real gap before they return. Keep both the per-frame composer bounds check and the particle separation check when changing these paths.

Selections and shared artwork use the same expand, travel and contract phases. Test rapid reversals with both a wide and a narrow destination. `SharedElement` is the general layout handoff, `SegmentedControl` controls one value and `GooeyTabs` associates tabs with panels. Preserve their different keyboard semantics.

An accepted event can deform an already visible surface. Keep the `SourceToast` timer, live region and wave synchronized to the title, description and notification key. Keep the visual response local. Apply only the receiving pulse to a confirmed drop. Leave unrelated actions and error messages still. At the slider limit the centers must coincide before contraction begins. Keep one disk until the value moves off the stop.

## v0.2.0

The first library version is maintained in [fantasy194/morphic](https://github.com/fantasy194/morphic) under MIT. The package specifier is `@fantasy194/morphic`. The initial distribution uses a Git tag and local npm tarballs. No registry account is needed to run the project.

The starting point was an independent HTML/SVG slider experiment and a standalone Liquid Motion System playground. The original eight interactions remain in `index.html`. The React implementation lives in `src/` and the playground in `site/`. The [live site](https://fantasy194.github.io/morphic/) keeps the original document at `original.html`. The compact slider study is available in `reference/gooey-slider-demo.html`.

## Decisions to preserve

- Use the exact concave fillet for two disks. Bound any soft edge by the actual tangent points. Keep foreground elements outside the filter. Only a moving number reel receives a separate speed-based blur.
- Use a shared layout identity for the selected surface, delayed springs for a meaningful sequence and place-value reels for numerical changes.
- Preserve pointer cancellation, native form reset, keyboard focus and reduced motion. A preview can be interrupted. A confirmed action belongs to its owner.
- Keep both the original demo and the new ESM package testable on their own. Keep source-only experiments out of the distribution.
- Keep the brand mark reproducible from `scripts/assets.mjs` and the underlying geometry. Its central blur is deliberately localized.

## Adding a component

1. Choose a layer under `src/components/` and export the public API from `src/index.ts`. Put ordinary layout in prefixed utilities. Register geometry and state styles in `src/styles.css`.
2. Add a bilingual entry to `site/catalog.json` and a working default export in `site/examples/Name.tsx`. Use public imports.
3. `scripts/docs.mjs` follows the public declaration barrel. Build the guides and Registry with `npm run build`. Review and commit both LLM files and the CDN outputs.
4. Test semantics, interruption, both motion modes and small viewports. Run the checks in [validation](validation.md).

The generated API and example files under `site/public/` and `site/generated/` are build outputs. Do not edit them directly. Store contributor-facing behavior in the guides and the component source.
