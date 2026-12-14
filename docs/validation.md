# Verification

These are local checks for the v0.3.0 release on Windows with Node 22.17 and npm 10.9. The [workflow](../.github/workflows/verify.yml) runs the core suite, package checks, Chromium tests and production site checks on Linux before deploying from main.

| Check | Local result |
| --- | --- |
| `npm run build` | TypeScript library and declarations, generated guides, strict site type check and Vite build passed |
| `npm test` | 26 tests passed, including the four original baseline checks |
| `npm run test:browser:all` | 301 passed across Chromium, Firefox and WebKit. Two protocol-specific cases skipped |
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

- The Select surface grows from the trigger, can flip above it and closes back into its source. The moving focus highlight stays separate from the committed value. Tests cover interruptions, outside dismissal, touch, focus return and reduced motion.
- The material preset changes spring and blur settings. The tab and segmented surfaces stretch across different label widths and follow RTL navigation. Loader drops separate, regroup and resume at the paused phase.
- Composer geometry, draft retention on rejection, IME input, filter membership across wrapped rows and notification return to the source. Toast timers pause on hover, focus and page visibility changes.
- Exact tangent points, path symmetry, detachment, containment, damping modes, interrupted springs, scheduling cleanup, server output and digit semantics.
- Original HTML identity and the eight prototype interactions. The SHA-256 of the reference `index.html` is `fc1581639d2d14129da3a5af54bf346f68138be8bdb4c78c17350781789e7459`.
- Keyboard focus and disabled choices, manual tab activation, popup focus return, controlled refusals, form submission, reset and canceled reset. A disabled tab can receive focus for discovery but cannot be activated.
- Drag cancellation, a click or touch alternative, live reduced motion, theme and language preferences, animation interruption and rolling number changes. The playlist test samples frames during the handoff.
- Narrow screens starting at 320 CSS pixels. Catalog navigation, visible examples and Markdown links. Automated axe checks on representative pages and fixtures in both themes.
- Every public React component has a matching declaration and example or belongs to a guide. The two committed LLM files must agree with the current guides, examples and declarations.

## Visual checks

The Select recording in the README comes from the running component in Chromium. The lab was checked at 1440 × 900 and 390 × 844. At fusion blur 0, 4 and 10, the two-disk outline and all twelve grip positions were unchanged in light and dark themes. The grips had no filtered or masked ancestor. Some edge pixels varied slightly at the highest blur setting.

## Limits

The touch-cancellation case uses the Chromium DevTools Protocol, so the Firefox and WebKit runs skip that one case each. Tap and mouse cancellation have separate cross-engine checks. Browser emulation does not cover physical phones or a manual screen-reader session. Playwright WebKit is not a test of Safari on Apple hardware. Automated accessibility checks are a starting point. No frame-rate or physical fluid simulation claim is made.
