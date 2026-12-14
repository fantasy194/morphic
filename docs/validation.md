# Verification

These are local checks for the v0.4.0 release on Windows with Node 22.17 and npm 10.9. The [workflow](../.github/workflows/verify.yml) runs the core suite, package checks, Chromium tests and production site checks on Linux before deploying from main.

| Check | Local result |
| --- | --- |
| `npm run build` | TypeScript library and declarations, generated guides, strict site type check and Vite build passed |
| `npm test` | 39 tests passed, including the four original baseline checks |
| `npm run test:browser:all` | 418 passed across Chromium, Firefox and WebKit. Two protocol-specific cases skipped |
| `npm run test:package` | Installed the tarball in separate React 18.2.0 and 19.3.1 consumers, checked TypeScript and rendered the 24 examples through React DOM Server in both |
| `node scripts/check-site.mjs` | Verified the four routes, the original HTML, the mark and all 29 links from `llms.txt` against the built files |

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

## Visual checks

The five README recordings come from running components in Chromium. The contour recording puts the slider, two-disk playground and form controls side by side. It uses the same provider and live components as the site. The comparison puts the three live previews side by side and interrupts the last change. The toast recording triggers four reminders before dismissal. Each GIF was decoded and sampled against the captured frames.

The production preview was exercised in English at 1400px and in Chinese at 390px with touch emulation. Both visited all 24 examples. A slow-motion Select stress check canceled 72 pointer requests with Escape at delays from 0 to 32ms, with no sheet left open.

Checked the first, middle and last selections in both themes on Chromium, Firefox and WebKit. Chromium keyboard checks at 320px and 932px confirmed 4px gaps on the standard tracks and 3px on the compact renderer control. Both layouts kept the focus outline visible.

For the two-disk playground, compare blur 4 and 10 with blur 0 at distance 102 and fillet radius 16. A 511 × 452 pixel crop at 1.75× device scale was sampled in both themes. At the default 4, no pixels beyond the two tangencies changed in any engine, allowing one pixel at each end and an RGB difference below 3 per channel. At the maximum 10, Chromium in dark mode had seven pixels outside that band with a peak difference of 6. The other five engine/theme pairs had none. At both settings the central strip of the neck stayed unchanged. The Chromium distance sweep also checked 12 pairs of center distance and fillet radius, including a shallow 3px fillet and the last frame before detachment.

Native CSS superellipse corners were available in the tested Chromium and WebKit builds. Firefox used the scaled circular fallback on CSS controls. SVG surfaces retained the same curves in all three engines.

## Limits

Earlier two-worker runs on Windows hit Firefox context teardown timeouts. The table records a full run using the default three local workers, with retries disabled. An early WebKit run exposed a race in the drag check. It now waits for the receiving disk to move before measuring the preview radius. The revised test passed five consecutive WebKit runs.

The touch-cancellation case uses the Chromium DevTools Protocol, so the Firefox and WebKit runs skip that one case each. Tap and mouse cancellation have separate cross-engine checks. Browser emulation does not cover physical phones or a manual screen-reader session. Playwright WebKit is not a test of Safari on Apple hardware. Automated accessibility checks are a starting point. No frame-rate or physical fluid simulation claim is made.
