# Maintainer handoff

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

1. Implement it in `src/` and export it from `src/index.ts`. Add any stylesheet to `src/styles.css`.
2. Add a bilingual entry to `site/catalog.json` and a working default export in `site/examples/Name.tsx`. Use public imports.
3. When introducing a new module, add the declaration filename to `scripts/docs.mjs`. Build the guides with `npm run build` and commit both LLM files.
4. Test semantics, interruption, both motion modes and small viewports. Run the checks in [validation](validation.md).

The generated API and example files under `site/public/` and `site/generated/` are build outputs. Do not edit them directly. Store contributor-facing behavior in the guides and the component source.
