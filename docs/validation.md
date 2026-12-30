# Verification

## v0.12.1

Start with Node 22.12+ and `npm ci`. If another checkout owns the default port, set `MORPHIC_TEST_PORT` for Playwright.

| Check | What it establishes |
| --- | --- |
| `npm test` and `npm run build` | Public variants, source layering, docs, core, offline RSI and Registry contracts, emitted ESM and standalone CSS, browser modules and site |
| `npm run test:package` | Actual tarball, React 18 and 19, all examples, opt-in host Tailwind aliases and plain CSS |
| `npm run test:package -- --baseline v0.12.0` | Check the old root and core type/value export names and run the trusted tag's original examples against the new tarball. Requires Git, tar and a locally available release tag that is an ancestor of HEAD. Names and samples do not cover all possible prop combinations |
| `npm run test:git` | Install the committed HEAD by SHA from an isolated local Git remote, run the package preparation hook and render the public API without relying on a workspace build. Ignores uncommitted changes |
| `npm run test:registry` | Real shadcn installation, retained edits, audit, TypeScript, Vite and interactive rendering |
| `npm run test:browser:all` | Chromium, Firefox and WebKit flows. Include the studio, keyboard access, IME, resizing, RTL, compact controls, portals, motion preferences and high contrast |
| `npm run check:cdn -- --all` | Local Morphic modules and CSS in the browser example with its public React import map. Public version availability requires a separate live check after release |
| `npm run preview` and `node scripts/check-site.mjs` | Built site, public examples and documentation URLs. Pass the actual local preview URL to the checker if using a different port |
| `npm run rsi:sweep -- --examples` | Every catalog example on one local site snapshot, with separate pages for eight combinations of language, theme, motion and width. Produces per-example reports and a summary when complete |
| `npm run rsi:dot -- --probe` | Current GitHub availability, checkout status and the daily component in one specific site build. See [evidence and failure modes](rsi.md) |
| `npm run rsi:visual -- --component InputGroup` | Capture the current render in two fixed Chromium environments. Rebuild after editing, then repeat with `--baseline <captureId>` to compare both screenshots and control bounds offline. Use `--examples` for all variants. Review differences manually |

Run `npm run build` without custom arguments before the browser probes. The local receipt in `.local/site-build/latest.json` pairs the build inputs with the served snapshot. Editing either invalidates the pairing. `npm run test:rsi` exercises stale inputs, concurrent builds, failed output and recovery in isolated folders.

For a deliberate host integration check, run `tests/browser/theme-scope.spec.ts`. It puts a compact shadcn scope and a light Cyan scope inside a dark host, switches system preferences and changes host roles while a portal is open. `tests/browser/flow-popover-outline.spec.ts` checks whether a connected outline follows live changes in curvature and local radius even when the box dimensions stay fixed. `tests/browser/studio.spec.ts` checks a retained draft, live scoped settings, narrow layouts and recovery when the source registry cannot be loaded.

After changing focus or cascade layers, run `material-feedback.spec.ts`, `step-focus05.spec.ts` and `field-focus05.spec.ts`. The current route retains its own text color. Keyboard focus over a hovered link must paint the label or glyph with its new background in the same frame. When checking conditional fallback rules, traverse nested CSS layers and keep feature queries intact. In the production build, repeat the `Navigation` and `Link` probes to check the keyboard handoff in all eight scenarios.

Run `example-counts.spec.ts` for the Surface and SectionHeader links, rolling counts, undo and Avatar fallbacks. Run `workspace-production.spec.ts` for keyboard and pointer resizing, edge cues and rounded frames at fractional scale. Check npm, GitHub, jsDelivr and shadcn on the installation page at 320px.

Run `cell-alignment.spec.ts` to check column alignment through editing, rejection, cancellation and sorting. The striped scroll test in `workspace-production.spec.ts` checks the rendered transition from a custom backing color to sharp content.

Run `material-continuity.spec.ts` for draft identity, local permissions, keyboard focus and token inheritance. Use `input-strokes.spec.ts` to compare actual outline coverage at 175% and `input-group-ssr.spec.ts` for the first render and narrow action targets. Check the preview and installation flows with `studio-install.spec.ts`.

## v0.11.0

- `compact-input-alignment.spec.ts` checks a 1163.97px search field with feedback set to 0.68 at device scale 1.75. Compare the actual button, rendered disk, icon centers and pointer target during hover and press. Check both text directions, keyboard clearing and reduced motion.
- `popover-contour.test.mjs` checks the contact edge during partial growth and overshoot, transposed corner radii and fractional gaps. `side-popover.spec.ts` checks real placement, seam colors, focus, narrow windows and a moving 34px trigger. Run `flow-popover-outline.spec.ts` and `popover-width.spec.ts` alongside it for vertical and detached surfaces.
- Open `#/components/MorphingPopover/side` at 320px and 1280px. Try both directions and the 8px gap. Check that the first visible frame starts at the button, clearing the query returns focus to the field and Escape returns focus to the trigger.

## v0.10.1

- `tests/site-components.test.mjs` checks site sources, public examples, recipes, the CDN page and fenced guide snippets. Native form structure is valid. Browser primitives belong inside the library. Local test fixtures can use native controls to test interoperability.
- `site-components.spec.ts` tests the live FieldLabel form in English and Chinese, including its code sample, reset behavior and keyboard order. The catalog sweep in `playground.spec.ts` looks for visible system choices and browser hints while allowing visually hidden form inputs.
- `example-loading.spec.ts` checks the development server's requests for individual examples. It delays one source request and fails another to verify that a new selection, focus and unsaved input stay intact.
- `calendar-v09.spec.ts` reverses a closing popover and an expanding field on the page clock. It checks the date under the pointer on every frame between press and release, then verifies the committed dates.
- Run `select-composition.spec.ts`, `calendar-composition.spec.ts` and `data-tooltips.spec.ts` for keyboard behavior and focus restoration in nested controls. Run `scripts/check-site.mjs` against the production preview and again against the deployed site.
- In `overlays.spec.ts`, check the last frame before radial menu removal. Each disk center must return to within a quarter pixel of the trigger. Reopening during exit must keep the active menu mounted.
- The `timeline-v09.spec.ts` checks press a heading mid-entrance. Verify a stationary release expands it, and both dragging away and cancelling resume its entrance without toggling the details.
- Run `actions-tooltip.spec.ts` with delayed native listeners. The first pointer movement during a Strict Mode mount should still reveal the hint. Check that Tab, Escape and pointer cancellation clear pending hints.

## v0.10.0

The library has 48 component entries and 103 examples. Check the built package, workbench and tagged browser files separately.

- `input-glide.test.mjs` and `input-loading.spec.ts` check geometry, stable selection, form data, cancellation, pause, visibility and reduced motion. Verify that a visible label or hint has no dots behind it.
- `floating-borders.spec.ts`, the outline tests and `palette-portals.spec.ts` compare live surfaces before and after a local border override. Check the perimeter, unchanged interior and absence of a halo separately. Include same-color rows, forced colors and flipped or detached panels.
- `flow-pair.test.mjs` and `flow-pair.spec.ts` cover one grip at full containment, re-separation, both renderers, touch, keyboard and pointer cancellation.
- `sidebar-motion.spec.ts` checks the moving highlight against the real scrollport, including a change of direction, short windows, manual scrolling and a return from mobile.
- Check the compact Input, Switch and RadioGroup examples with keyboard, form reset, reduced motion and both themes. Change sizes during normal motion and verify the switch thumb and segmented highlight stay aligned. Check ordinary and segmented radios, native Input `size`, narrow wrapped actions, and the switch's 44×32px desktop and 44×44px touch targets, including a touch device with a mouse.

## v0.9.0

The directory has 48 component entries and 99 examples. Run `npm test`, `npm run build`, `npm run test:package` and `npm run test:browser:all` before verifying the production site and browser distribution. The baseline stays directly runnable.

| Area | Coverage |
| --- | --- |
| Calendar | `calendar-v09.spec.ts` samples year and month transitions in both directions and checks that Apply stays under the pointer when a shortcut opens a taller editor during the unfold. Day text and travelling dots must never paint over each other. `calendar.spec.ts` commits a day before the first spring step and checks that the popup closes, returns focus and reopens on the saved date. Open all seven examples, including the inline view. Check corner curvature, the visible month, keyboard focus and the value submitted after Apply. |
| Source Toast | `source-toast-stack.spec.ts` checks origin geometry, reversal, queues, interaction, timers, focus and viewport changes. In the live example, add three reminders, undo one and clear the notifications. Two reminders should remain. The single capsule stays available at `#/components/SourceToast/single`. |
| Text and symbols | `text-transition.spec.ts` checks rolling labels, interruption, container size, visibility to assistive technology and reduced motion. `visual-language.spec.ts` checks the icon picker, old example URLs, theme persistence and the gap between names and example counts. |
| Themes and fonts | Compare both modes of the eight palettes. Verify the primary material, its ink, nested overrides and the return to local defaults in an open popup. Check both Manrope and Noto Sans SC on the Chinese site. The library stylesheet should make no font requests. |
| Timeline and chart | Insert an event above an expanded row and check its state after removal. Compare tick centers to marks in English and Chinese after the fonts load. Check signed stacks, missing observations, keyboard range controls, dragging and the data table. Tests using Chromium's touch protocol are skipped in Firefox and WebKit. |
| Release | Run `node scripts/check-site.mjs` against the preview. Run `npm run check:cdn -- --all` for local assets. After publishing the Git tag and Pages site, use `npm run check:cdn -- --live --all` to verify the public example, brand colors, public exports and all three file digests. |

An automated accessibility scan of all 99 previews found no violations of the tested WCAG 2.0 and 2.1 A/AA rules in light Aqua at 1320px and dark Cyan at 360px. The seven open calendar examples also passed those checks across all 16 palette and mode combinations. Repeat keyboard and visual checks separately.

## v0.8.0

The workbench contains 48 component entries and 96 examples. Verify the source checkout, the packaged library and the browser distribution independently.

| Check | What was verified |
| --- | --- |
| Clean build | Exported source files without generated folders or dependencies, then ran `npm ci`, `npm run build` and `npm test`. All 117 checks passed. The 162 library files, 129 site files, three CDN files and both text indexes matched the working build byte for byte. |
| Package boundary | `npm run test:package` installed the tarball, type-checked and server-rendered all 96 examples with React 18.2.0 and 19.3.1. A separate React 19.2.7, TypeScript 6.0.3 and Vite 8.0.16 consumer built the calendar form and rendered the 46 unchanged v0.7.2 examples in English and Chinese on the server. |
| Form data | In Chromium, Firefox and WebKit, the installed package submitted local dates, two named endpoints, second-precision times and repeated day values. Checks used the same instant in Asia/Shanghai and America/Los_Angeles on the US spring clock change, with desktop and 320px layouts. |
| Hydration | A separate consumer hydrated server-rendered calendars in all three engines. Keyboard navigation crossed February 29 into March, a relative preset preserved seconds and resetting the form restored its initial values. |
| Nested themes | The production site check compares the computed background, text, accent and floating panel colors of a nested theme with the equivalent root theme for each of the six palettes in both modes. |
| Site and distribution | The production site check followed 56 index links. The directory loads neither source nor API payload. Opening a calendar example loads source, and choosing API loads the declarations. `npm run check:cdn -- --all` exercised the three local browser assets with the guide's React import map. |
| Narrow layouts | Opened all 96 examples at 320px and 360px in each browser engine. Checked document width, preview layout and script errors. Also checked the calendar popups separately with their editors open. |
| Multiple dates | Placed the trigger near the point where its popup would change sides. After the first pick the next target moved less than one CSS pixel over twelve frames in each engine. Clicking its original coordinates selected the correct day. The 320px RTL check covers scrolling selected dates, selection limits, keyboard removal and cancellation. |

For a manual calendar check, open `#/components/Calendar`. Reopen the pill while it is folding, switch between the month and year, and return to a day using the keyboard. In the range example, choose the later day first. Verify the connected preview stops at each week boundary. In multiple mode, cross a month boundary and cancel before applying. In the quick menu, edit a relative time and check that the confirmed interval becomes fixed.

At `#/components/data`, changing the draft must leave the chart intact until Apply. Selecting a chart point updates the timeline. At `#/components/MorphicTable/manual`, select rows across pages and toggle the selected-row cache to check when batch actions are available. Turn on **Refuse page size changes** and confirm the page size stays with the host. This example computes one response page locally. Live request ordering belongs to the host.

## v0.7.2

The first-render checks in `tests/browser/menu-unified.spec.ts` send Shift+F10 as soon as a target mounts. They cover a parent supplied by ref and a table row inferred from the trigger. They check that the event is handled, the menu opens and Escape restores focus without choosing an action. All six cases reproduced the missed shortcut on v0.7.1 and passed after the fix in Chromium, Firefox and WebKit.

## v0.7.1

- A clean export of the staged files passed `npm ci`, all 55 unit and documentation checks, and `npm run build`. The 114 library files, 73 site files and three browser files matched the local build byte for byte. The package checks installed the tarball, checked TypeScript and rendered all 46 examples under React 18.2.0 and 19.3.1.
- In the project table, open the first row's menu over the two selected rows. Flip the menu above a lower row and compare both directions. The tests compare the shadow at zero and normal elevation, including a local override that exactly matches the row fill. They sample both sides, the edge, the join and the center of the button. Move the pointer away and press Escape to compare the opacity of the source and joint as they fade.
- The production preview showed distinct fills for selected rows and menus in all twelve combinations of palette and mode. The ellipsis, connector and panel used the same fill. A context click on a cell produced a detached menu. The forced-colors checks cover a visible system boundary and the active option.
- At 320px the guide switches between Git and jsDelivr with the arrow keys and preserves the selected route on reload. Both the downloaded file and the text passed to the copy action ran outside the project in Chromium.
- Chromium, Firefox and WebKit ran the standalone HTML with the local release files and React from jsDelivr. A separate 390px page using the same import map and `<Menu contextual>` showed both shadows in light and dark mode, restored focus on Escape and ran the selected action on a context click.
- `node scripts/check-site.mjs` checked all 40 links from `llms.txt` against the production preview, including the standalone example. The browser suite covers 1,227 cases across three engines. Four depend on Chromium-only features as described under Limits.

### Verify browser distribution

Run `npm run check:cdn -- --all` after building. The test opens `docs/cdn.html` from disk and intercepts the project's GitHub CDN URLs with the files in `cdn/`. It loads React and React DOM from jsDelivr. Use `npm run check:cdn -- --live --all` only after publishing the tag and deploying Pages. This mode loads the public page without interception, compares SHA-256 digests of the HTML, JS and CSS, and exercises the select, slider, dark palette and standalone geometry module. Omit `--all` for Chromium alone.

## v0.7.0

These are local checks for the v0.7.0 release on Windows with Node 22.17.0 and npm 10.9.2. The [workflow](../.github/workflows/verify.yml) runs the core suite, package checks, Chromium tests and production site checks on Linux before deploying from main.

| Check | Local result |
| --- | --- |
| `npm run build` | TypeScript library and declarations, generated guides, strict site type check and Vite build passed |
| `npm test` | 53 tests passed, including the four original baseline checks and the Git install command in both READMEs and the guide |
| `npm run test:browser:all` | 1,212 cases across Chromium, Firefox and WebKit. 1,208 passed on the first run and 4 were skipped for platform reasons. |
| `npm run test:package` | Installed the tarball in separate React 18.2.0 and 19.3.1 consumers, checked TypeScript and rendered all 46 examples through React DOM Server in both |
| `node scripts/check-site.mjs` | Verified the version on Morphic Data, the installation tag, palette persistence, the four main routes, six input patterns, optional input actions, button width changes, growing composer, task table, original HTML, mark and all 39 links from `llms.txt` against the built files |

The release checks ran in a clean export of the staged files after `npm ci`, with three browser workers. The 114 library files and 72 production site files matched the local build byte for byte. See [Limits](#limits) for the clipboard and touch cancellation cases.

## Reproduce

```sh
npm ci
npm test
npm run build
npm run test:package
npx playwright install chromium firefox webkit
npm run test:browser:all
```

For a smaller check, use `npx playwright install chromium --only-shell` and `npm run test:browser`. Playwright starts the dev server on port 5183. Tests keep their fixtures under `site/checks/`, outside the static site build.

To check static output, start `npm run preview`, then run `node scripts/check-site.mjs` in another terminal. To check a deployed copy against the same local build, pass the full site URL as its first argument.

## What the tests cover

- Resolve old names, translated action labels and prop names to the same component. Open individual examples directly, use Back and Forward, and verify the active code and API.
- Toggle radio presentation while an option has focus. Confirm focus, native form data, cancellation and reset. Check stepped ranges with a non-divisible maximum and verify that a refused update never commits.
- Test six input patterns with controlled refusals, reset, composition, keyboard controls, focus return, interrupted transitions, content wrapping and slow motion. Confirm a new line retargets the height spring without scaling or filtering text.
- Check that pointer feedback, keyboard focus and the accepted selection remain independent. Verify the two grip fills in both lab renderers, the continuous tint on editable surfaces, checks, row context, portal inheritance, system contrast, and reduced motion. Compare focus pixels at the neck of the Select and input surfaces to catch seams.
- Compare all eight palettes in light and dark modes. Check the header, liquid bodies, text contrast, links and portaled menus. Verify that fast changes leave the last selection in place, that the reveal originates at the action, and that motion reduction never delays a change.
- Check `Input filters` and `Select` over contrasting surfaces. Compare the outer edge with `--mp-floating-border: transparent` while the panel is open. The joint must stay seamless, foreground controls keep their original geometry and forced colors keep a visible system boundary.
- Check search, facet counts, sorting, grouping, column movement, selection across pages and inline editing. Resolve and reject pending edits while a record is hidden, re-ordered or removed. Ensure selection keeps cell alignment and rounded boundaries free of dividing lines.
- Verify that the directory includes both collections, legacy deep links resolve, and labels and examples remain usable in English and Chinese. Copying code should reproduce the displayed source.

- Sweep 3,001 exponents between 2 and 5 to detect invalid coordinates or a folded profile. With a browser clock paused, switch among six exponents at six spring positions in a single-line and a multiline composer. Check the tangent, action radius and bounds without advancing the spring.
- Verify live editing, keyboard bounds, English and Chinese labels, material changes, code export, reload, route navigation and reset. Render the provider on the server and hydrate form controls. Check that portals receive the local profile without changing the document.
- Check that the geometry playground, Select and Filter Chips use the same resting blur, that zero leaves the exact arcs in place and that only a bridge path carries the filter. The open Select sheet also meets the visible trigger neck with a common tangent.
- The Select surface grows from the trigger, can flip above it and closes back into its source. The moving focus highlight stays separate from the committed value. Escape can cancel a pending press before the first frame and during the frame that requests focus transfer.
- The material preset changes spring and blur settings. The tab and segmented surfaces expand, travel and contract across different label widths. Tests project both contours onto the corner normal and check the resting gap on both ends. They also cover interruptions, resize and RTL navigation.
- The same movement carries artwork across containers and moves a switch thumb within a fixed target. Rolling digits soften in proportion to speed. Punctuation and still digits stay sharp. Changing the OS motion preference mid-roll clears the effect.
- At the maximum stop the slider disks first share a center, then shrink to a single resting disk. Tests cover re-grabbing it, cancellation and a host that rejects the new value. The drop target rebounds after an accepted drop. Loader drops separate, regroup and resume at the paused phase.
- Composer geometry, draft retention on rejection, IME input, filter membership across wrapped rows and notification return to the source. Toast timers pause on hover, focus and page visibility changes. Repeated notifications, changes to just the content and rapid interruptions deform the surface without moving its button. The tests cover 260px and 430px widths, opting out of the ripple and reduced motion.
- Exact tangent points, path symmetry, detachment, containment, damping modes, interrupted springs, scheduling cleanup, server output and digit semantics.
- Original HTML identity and the eight prototype interactions. The SHA-256 of the reference `index.html` is `fc1581639d2d14129da3a5af54bf346f68138be8bdb4c78c17350781789e7459`.
- Keyboard focus and disabled choices, manual tab activation, popup focus return, controlled refusals, form submission, reset and canceled reset. A disabled tab can receive focus for discovery but cannot be activated.
- Drag cancellation, a click or touch alternative, live reduced motion, theme and language preferences, animation interruption and rolling number changes. The playlist test samples frames during the handoff.
- Narrow screens starting at 320 CSS pixels. Catalog navigation, visible examples and Markdown links. Automated axe checks on representative pages and fixtures in both themes.
- Every public React component has a matching declaration and example or belongs to a guide. The two committed LLM files must agree with the current guides, examples and declarations.

## v0.7.0 visual checks

The production preview covered 46 examples at four settings in Chromium. At 320px, the checks used Chinese in light blue and English in dark violet. At 1360px, they used Chinese in dark slate and English in light teal. The 184 checks found no horizontal page overflow, clipped active example selector, page exceptions or axe violations in the example header and preview. The checks allowed scrolling inside the table and selection tracks.

On the Button page, the English label expanded from about 104px to 162px, overshooting by about 1.5px. The reverse change returned to the original width. At one pointer position the magnetic surface and label both moved 12px to the left and about 4px up. The native target kept its original bounds. Separate tests interrupt the resize and turn off attraction while the surface is moving.

Toggling `clearable` and `endAction` on the Input page retained the same input, draft and selected range. The form sent the new task by Enter and by its own button. Changing the global exponent from 2 to 5 changed the plain field’s SVG path. Forced colors used the material contour. The back link kept its keyboard cue on the icon in both collections.

The previous tag’s 45 examples also compiled against the new public declarations and rendered in English and Chinese through React DOM Server. This check covers the example imports and props used in v0.6.0. Host styles that reach into component internals may still need changes.

A separate React 19.3.1 project installed the tarball, rendered a form on the server, built the client with Vite and hydrated it in Chromium at 320px and 1200px. Toggling field actions kept the selection. Clearing, submitting by button or Enter, bookmarking and sending a suggested prompt worked without hydration errors.

Two Firefox cases originally ended while the visible digits were still rolling. A traced run logged a React update warning 10ms after Playwright reported the context closed. The task filter and number reversal tests now check every visible digit at rest, including its blur and position. Both tests passed six consecutive times in Firefox without the warning.

## Earlier v0.6.0 visual checks

In Chromium at 390px and 1360px, the theme reveal began at the chosen control. Switching palettes, following the system theme and using the light or dark shortcut preserved the sorted rows, current page and selection count. The checks also compared the shadow on the open filter panel with the shadow disabled, in both light and dark mode.

## Earlier v0.5.0 visual checks

An independent Vite app installed the tarball and built a production bundle using the package exports. It rendered all 45 examples and checked input actions, growing fields, navigation, task editing, selection, pagination, a notification and the two-disk control.

The same consumer built the full `Tasks.tsx` and `tasks.css` example from the generated data guide using just the public component styles and the recipe. At widths of 320, 680 and 1366 CSS pixels, Shift+F10 opened the row menu, Escape restored row focus, and a renamed task appeared in its activity history. The focus mark also stayed at the visible trailing edge in a 375px right-to-left layout.

The production preview in Chromium was checked at 1440px (English, light), 320px (Chinese, dark, reduced motion) and 390px (Chinese, light). Each pass visited 45 component previews plus the playground, directory, input collection, task table, showcase and guide. No document-level horizontal overflow, invalid SVG path data or page errors appeared in those 153 visits. The table keeps an internal horizontal scroll area on narrow screens.

The [keyboard recording](../assets/keyboard-focus.gif) shows the two grip fills appearing, staying on the moving disks during separation and fusion, and disappearing on focus exit. The 87 frames cover 5.95 seconds of playback. The row focus check scrolls a 375px viewport to the start, middle and end of a wide table. At all three offsets the mark stays within 1.5px of its intended position. A separate check selects and deletes part of a mixed Latin and Chinese draft in each theme.

The [composer recording](../assets/composer-height.gif) has 104 frames from the production build. At this text size the measured height goes from 56px through 80px and 104px to 128px and returns to 56px. The mark stays under the editable body while the send button separates. The [project task image](../assets/project-tasks.png) shows joined and isolated selected rows in the same table.

## Earlier v0.4.0 visual checks

The five README recordings come from running components in Chromium. The contour recording puts the slider, two-disk playground and form controls side by side. It uses the same provider and live components as the site. The comparison puts the three live previews side by side and interrupts the last change. The toast recording triggers four reminders before dismissal. Each GIF was decoded and sampled against the captured frames.

The production preview was exercised in English at 1400px and in Chinese at 390px with touch emulation. Both visited all 24 examples. A slow-motion Select stress check canceled 72 pointer requests with Escape at delays from 0 to 32ms, with no sheet left open.

Checked the first, middle and last selections in both themes on Chromium, Firefox and WebKit. Chromium keyboard checks at 320px and 932px confirmed 4px gaps on the standard tracks and 3px on the compact renderer control. Both layouts kept the focus outline visible.

For the two-disk playground, compare blur 4 and 10 with blur 0 at distance 102 and fillet radius 16. A 511 × 452 pixel crop at 1.75× device scale was sampled in both themes. At the default 4, no pixels beyond the two tangencies changed in any engine, allowing one pixel at each end and an RGB difference below 3 per channel. At the maximum 10, Chromium in dark mode had seven pixels outside that band with a peak difference of 6. The other five engine/theme pairs had none. At both settings the central strip of the neck stayed unchanged. The Chromium distance sweep also checked 12 pairs of center distance and fillet radius, including a shallow 3px fillet and the last frame before detachment.

Native CSS superellipse corners were available in the tested Chromium and WebKit builds. Firefox used the scaled circular fallback on CSS controls. SVG surfaces retained the same curves in all three engines.

## Limits

Two trusted touch gesture cases use Chromium’s DevTools Protocol. Two real clipboard copy cases require Chromium’s clipboard permissions. Firefox and WebKit skip those four cases each. Headless WebKit on Windows also skips the trusted paste case because its native paste event supplies no data. Tap, pointer cancellation, synthetic paste and clipboard success and failure with a test clipboard have separate checks.

In the v0.7.0 and v0.7.1 production previews, axe found no violations with the task row menu closed or within the open menu itself. A full-page scan of the open state flagged `aria-hidden-focus` on six Base UI `data-base-ui-focus-guard` elements around the trigger and portal. These elements forward focus. The keyboard tests check Tab to the next action, Shift+Tab back to the trigger and Escape to close and restore focus.

Browser emulation does not cover physical phones or manual screen-reader use. WebKit on Windows does not establish Safari behavior on an Apple device. These checks do not measure frame rate or physical accuracy.
