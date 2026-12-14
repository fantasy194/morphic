# Verification

These are local checks for the v0.3.0 release on Windows with Node 22.17 and npm 10.9. The [workflow](../.github/workflows/verify.yml) runs the core suite, package checks, Chromium tests and production site checks on Linux before deploying from main.

| Check | Local result |
| --- | --- |
| `npm run build` | TypeScript library and declarations, generated guides, strict site type check and Vite build passed |
| `npm test` | 28 tests passed, including the four original baseline checks |
| `npm run test:browser:all -- --workers=2` | 376 passed across Chromium, Firefox and WebKit. Two protocol-specific cases skipped |
| `npm run test:package` | Installed the tarball in separate React 18.2.0 and 19.3.1 consumers, checked TypeScript and rendered the 24 examples through React DOM Server in both |
| `node scripts/check-site.mjs` | Verified the four routes, the original HTML, the mark and all 29 links from `llms.txt` against the built files |

## Reproduce

```sh
npm ci
npm test
npm run build
npm run test:package
npx playwright install chromium firefox webkit
npm run test:browser:all -- --workers=2
```

For a smaller check, use `npx playwright install chromium --only-shell` and `npm run test:browser`. Playwright starts the dev server on port 5183. Tests keep their fixtures under `site/checks/`, outside the static site build.

To check static output, start `npm run preview`, then run `node scripts/check-site.mjs` in another terminal. To check a deployed copy against the same local build, pass the full site URL as its first argument.

## What the tests cover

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

The four README recordings come from running components in Chromium. The comparison puts the three live previews side by side and interrupts the last change. The toast recording triggers four reminders before dismissal. Each GIF was decoded and sampled against the captured frames.

The production preview was exercised in English at 1400px and in Chinese at 390px with touch emulation. Both visited all 24 examples. A slow-motion Select stress check canceled 72 pointer requests with Escape at delays from 0 to 32ms, with no sheet left open.

Checked the first, middle and last selections in both themes on Chromium, Firefox and WebKit. Chromium keyboard checks at 320px and 932px confirmed 4px gaps on the standard tracks and 3px on the compact renderer control. Both layouts kept the focus outline visible.

For the two-disk playground, compare blur 4 and 10 with blur 0 at distance 102 and fillet radius 16. A 511 × 452 pixel crop at 1.75× device scale was sampled in both themes. Counting RGB differences of at least 3 in any channel, outside the two tangencies with a one-pixel allowance, Chromium and WebKit each had zero changed pixels. Firefox had 25 pixels along one row on the lower edge of the left disk. Those pixels were identical at blur 4 and 10. The softened neck remained visible without a broad halo. Paths and grip positions remained stable.

## Limits

The touch-cancellation case uses the Chromium DevTools Protocol, so the Firefox and WebKit runs skip that one case each. Tap and mouse cancellation have separate cross-engine checks. Browser emulation does not cover physical phones or a manual screen-reader session. Playwright WebKit is not a test of Safari on Apple hardware. Automated accessibility checks are a starting point. No frame-rate or physical fluid simulation claim is made.
