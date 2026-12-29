---
name: Morphic
description: "A flat, fluid design language for meaningful motion."
colors:
  background-light: "#f8f8fb"
  panel-light: "#ffffff"
  surface-light: "#f1f1f6"
  track-light: "#d8d6e3"
  line-light: "#e0dfe8"
  text-light: "#201e2c"
  muted-light: "#645f76"
  accent-light: "#6740db"
  accent-ink-light: "#ffffff"
  soft-light: "#eae4ff"
  focus-light: "#6031d7"
  danger-light: "#af2645"
  background-dark: "#141419"
  panel-dark: "#1e1e25"
  surface-dark: "#292932"
  track-dark: "#454251"
  line-dark: "#393843"
  text-dark: "#f4f3fb"
  muted-dark: "#b1adbf"
  accent-dark: "#bba3ff"
  accent-ink-dark: "#221738"
  soft-dark: "#3b3059"
  focus-dark: "#c0adff"
  danger-dark: "#ff94a7"
  stage-light: "#e8e4ff"
  stage-ink-light: "#4c3a80"
  disk-light: "#7351eb"
  stage-dark: "#2c2547"
  stage-ink-dark: "#dccfff"
  disk-dark: "#b49aff"
typography:
  display:
    fontFamily: "Manrope, Manrope Variable, Noto Sans SC Variable, Noto Sans SC, PingFang SC, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "clamp(2.2rem, 4.3vw, 3.4rem)"
    fontWeight: 780
    lineHeight: 1.14
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Manrope, Manrope Variable, Noto Sans SC Variable, Noto Sans SC, PingFang SC, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "25px"
    fontWeight: 760
    lineHeight: 1.14
    letterSpacing: "-0.032em"
  title:
    fontFamily: "Manrope, Manrope Variable, Noto Sans SC Variable, Noto Sans SC, PingFang SC, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 720
    lineHeight: 1.14
    letterSpacing: "-0.018em"
  body:
    fontFamily: "Manrope, Manrope Variable, Noto Sans SC Variable, Noto Sans SC, PingFang SC, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "15px"
    lineHeight: 1.65
  control:
    fontFamily: "Manrope, Manrope Variable, Noto Sans SC Variable, Noto Sans SC, PingFang SC, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "0.9rem"
    fontWeight: 650
    lineHeight: 1.2
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Consolas, Liberation Mono, Noto Sans Mono CJK SC, Noto Sans SC Variable, Noto Sans SC, PingFang SC, Microsoft YaHei, monospace"
    fontSize: "13.5px"
    lineHeight: 1.7
rounded:
  input: "12px"
  control: "14px"
  card: "16px"
  workbench: "24px"
  round: "50%"
spacing:
  space-8: "8px"
  space-12: "12px"
  space-16: "16px"
  space-24: "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent-light}"
    textColor: "{colors.accent-ink-light}"
    rounded: "{rounded.control}"
    padding: "0.65rem 1.1rem"
  button-secondary:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.text-light}"
    rounded: "{rounded.control}"
    padding: "0.65rem 1.1rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text-light}"
    rounded: "{rounded.control}"
    padding: "0.65rem 1.1rem"
  input:
    backgroundColor: "{colors.surface-light}"
    textColor: "{colors.text-light}"
    rounded: "{rounded.input}"
    padding: "0.65rem 0.85rem"
  example-card:
    backgroundColor: "{colors.panel-light}"
    textColor: "{colors.text-light}"
    rounded: "{rounded.card}"
    padding: "19px 24px 16px"
---

# Morphic design system

## Overview

**Motion serves meaning**

Morphic gives a flat interface a sense of continuity. Keep a selection recognizable when it moves. Use position, shape and timing to explain a change. The playground opens with cool neutrals, violet controls and a lavender work area.

Liquid Motion System provides direct manipulation, ordered entrances, shared elements and rolling numbers. With reduced motion, the same state and actions remain available immediately.

- Flat, tonal surfaces with a matching light and dark treatment for each palette.
- Two unequal disks meet along a precise concave fillet. The brand mark softens only the neck.
- Stable text, icons, focus marks and hit targets around moving surfaces.
- Interruptible, purposeful motion that respects the system preference for reduced motion.

## Colors

**Color roles.** Pick the color family with `data-mp-palette` and the brightness with `data-mp-theme`. The eight presets are `violet` (default), `blue`, `teal`, `aqua`, `cyan`, `amber`, `rose` and `slate`. Use `MorphicProvider palette="shadcn"` to inherit the host’s semantic colors. Use roles from `src/styles/tokens.css` throughout a component. Keep success and error colors independent of the chosen accent.

| Pair | Function |
| --- | --- |
| `--mp-accent` and `--mp-accent-ink` | Selected controls, small actions and their foregrounds |
| `--mp-primary` and `--mp-primary-ink` | Optional fill and text for a solid primary Button. Aqua and Cyan use the bright material with dark text. Other presets use the accent pair. |
| `--mp-soft` and `--mp-text` | Selected backgrounds and readable labels |
| `--mp-bg` and `--mp-panel` | Page and primary work surfaces |
| `--mp-surface`, `--mp-track` and `--mp-line` | Control backgrounds, tracks and fine separators |
| `--mp-text` and `--mp-muted` | Main text and supporting information |
| `--mp-motion` and `--mp-motion-ink` | Large liquid bodies and their grips |
| `--mp-focus` and `--mp-soft` | Active focus and selected surfaces |
| `--mp-danger` and `--mp-success` | Error and completion states |

The site also defines `--stage`, `--stage-ink` and `--blob` for the large experiment. The frontmatter records the exact values for both themes.

## Typography

Use variable Manrope for the Latin alphabet and figures. Noto Sans SC supplies simplified Chinese. Set `--mp-font` on a host to replace the base face. Override `--mp-heading-font`, `--mp-control-font` or `--mp-number-font` where one role needs a different face. Code uses `--mp-code-font`. The reference site serves its own font subsets, and the library falls back to locally available fonts.

- The responsive playground title uses the `display` token. Component reference titles range from 35px to 47px.
- The `headline` and `title` tokens describe section and example headings.
- Site body copy uses `body`. Guide paragraphs are 16px.
- The `control` token describes a library button. Site labels and navigation use 13–14px. Code uses `code`. Rolling digits use tabular figures to stabilize column widths.

## Layout

The playground shell is at most 1200px wide with 50px desktop gutters. Its workbench pairs a flexible stage with a settings panel (`1.93fr` and `minmax(315px, 1fr)`). Examples occupy three columns with 16px gaps. The reference layout pairs a 238px sidebar with a flexible content column.

At 1080px the gutters narrow to 32px and the example gap to 12px. At 940px examples use two columns. At 780px the workbench stacks, gutters become 20px and a select replaces the reference sidebar. At 570px examples become one column. At 385px gutters narrow to 13px.

## Elevation and depth

Use adjacent fills and thin borders for resting surfaces. Give a floating surface a solid one-pixel outline in `--mp-floating-outline`. Set `--mp-floating-border` on a parent to override its color. A joined trigger and panel have a single outside contour. Leave the center of the join clear, even as it opens or flips. Keep focus marks visible independently of the border.

**Foreground clarity.** Keep labels, icons, focus marks and interactive targets outside fusion filters. A short label can roll and soften on its own layer while its container moves. The accepted label stays accessible throughout.

**Iconography.** Use the Lucide set in `Icon` with currentColor, consistent stroke weight and optical sizes appropriate to the adjacent type. Give icon-only actions a name. Preserve original paths for geometry, data and animation. Keep the Morphic mark distinct.

## Motion

**Confirmation.** Use an animation to show a relationship or a confirmed state. Wait for the operation to succeed before showing success.

The shared defaults are stiffness 320, damping ratio 0.76, attraction 0.65 and fillet radius 16 SVG units. Springs accept new targets during a transition. Stagger defaults to 45ms between items with a 450ms cap. Number reels start 18ms apart by default.

The accordion samples its spring every 16ms up to the first crossing of its natural height or a 768ms limit. It passes these samples to CSS `linear()` and uses `ease-out` as a fallback. The menu icon follows the same spring as the first action. Reduced motion reveals final state immediately.

**Press feedback.** Hover hints at the target. Press compresses only its material. Release returns the surface to rest. Use `--mp-feedback` as a unitless multiplier, default 1, range 0–1.5. CSS surfaces use `--mp-feedback-duration` (200ms) and `--mp-feedback-ease` (`cubic-bezier(0.2, 1.3, 0.3, 1)`). Spring-driven surfaces share the provider. Zero and reduced motion preserve state, focus and contrast. Disabled and destructive controls remain still.

**Focus and selection.** Focus identifies the next keyboard action. Tint the editable material as a whole and coordinate its label, icon and caret. Give separate actions their own focus fill. In a segmented control or tab list, offset the contact face 2px along the selected surface’s normals. Keep the selection with the committed value until activation. Reverse the grip dots on a two-disk field. Compact actions can use a short mark. Tune its size with `--mp-focus-size` (4px) and `--mp-focus-span` (44px). Use `--mp-focus-wash` (10%) and `--mp-focus-time` (260ms) for the field response. Preserve a system outline in forced colors.

**Content-driven growth.** When lines wrap, measure the text or tokens at the natural width. Move the field height with the same spring as its material, even on a reversal. Keep the native editing surface mounted. Never stretch text, caret, selection or icons. Restore the initial height directly and respect reduced motion.

## Shapes

The default corner radius is 14px. Inputs use 12px, examples 16px and the playground workbench 28px. Panel borders typically use a 1px theme line. A single Lamé exponent sets the corner profile for fields, buttons, rectangular overlays and selection tracks. Use 3 by default, 2 for circular corners or up to 5 for straighter sides. Circular contact points stay round.

The signature shape joins two unequal disks with circular arcs tangent to both. The bridge disappears at the geometric threshold. The shared fusionBlur setting defaults to 4 drawing units. Keep softness local to the joint. Follow Filter Chips by softening one connecting path beneath the solid bodies. A value of 0 preserves the analytic arcs. The brand mark places the pair inside a fourth-order superellipse and softens the neck locally. Multi-object fusion can use a bounded SVG filter.

## Components

- **Buttons** use accent and accent ink for primary actions, a bordered surface for secondary actions and transparency for ghost actions. The inner surface has `0.65rem 1.1rem` padding and a minimum height of 44px. Keyboard focus leaves a short mark near the bottom. Use foreground ink on primary buttons and a system outline in forced colors.
- **Inputs** use a 48px field or a 32px field at compact density, a 1px line, 12px corners and a muted placeholder. Invalid fields use the danger color for the border and error text. Use `InputGroup` to place text or buttons around a single editor. Its native `size` stays numeric.
- **Switches and selections** keep a stable hit target. A switch uses a circular thumb and a 48 × 44px target around a 48 × 28px track. The compact track is 32 × 18px. Keep its target 44px wide and at least 44px high on touch screens. Segmented controls and tabs pair an adjustable superellipse track with a matching inset highlight. Maintain 4px around the resting selection, 3px in compact layouts. Keep at least 1px of the track visible during expansion.
- **Navigation** marks the current route independently from keyboard focus. Change focus ink and its background in the same frame. Let the label respond in a horizontal bar and the glyph respond on a wide link with a trailing icon.
- **Select** joins a 48px-high field and its arrow with a concave neck. Grow the options from that disk. Keep the preview highlight distinct from the check on the selected row. On dismissal the sheet returns to the same disk.
- **Related actions** can join, separate, attract, derive from one source or transfer a selection. Same-row filter chips can merge. A highlight expands before it travels and contracts on arrival. Keep its text and hit targets fixed.
- **Organic motion** follows an event. A new notification sends a wave along its existing capsule. A drop target rebounds only on acceptance. A slider contracts after the disks become one. Allow these responses to settle completely.
- **Input surfaces** keep text, icons, placeholder and caret outside the moving paint. The native field owns selection and composition. Connected buttons can separate without changing the field's hit rectangle.
- **Data surfaces** keep a stable reading grid. Use a 54px row in the task example. Pair the selection fill with a continuous leading rail. The row focus mark stays on the visible trailing edge during horizontal scrolling. Draw dividers only between unselected rows. Reserve the same space for a transparent edge where a selection starts or ends. Inline controls can use the 36px compact picker. Show a distinct label and mark for each status.
- **Rolling digits** soften briefly in proportion to speed. Keep punctuation, units and stationary digits sharp. Reduced motion and zero fusion blur remove that effect.
- **Navigation** uses a 3px accent underline to mark the current page. The selected link and hovered links use the main text color. Keep component families under Components and show the current entry in the vertical index.
- **Examples** use a flat panel, fine border, 16px corners and space for interacting with the control.
- **Liquid geometry** offers both a geometric renderer and a filter preview. Arrow keys, Home, End and Escape complement pointer manipulation.
- **Overlays** use panel surfaces, line borders and a shared corner radius. Dialogs add a backdrop and 24px content padding.

## Choosing a component

Name a control for the action or value it owns. Add a capability when the interaction still edits the same value. The site presents the result as one component with examples. For instance, `Input` can reveal a clear action, show validation, anchor a filter panel and host a separate trailing action. The input, selection and accessible label keep their identity. A composer commits a message and a token editor commits a list, so they have their own contracts.

Apply the same rule to the site. A leading chevron and a trailing source glyph use the two icon slots on `Link`. A label change on `Button` can move its intrinsic edges. Magnetism translates the label, icon and background together while the stationary button receives input. Use [component boundaries](docs/design-language.md#component-boundaries) when considering a new variation.

## Implementation checklist

- Do build the site from the public components. Keep routing, page layout and example data in the site. Extend a library primitive when the site needs a reusable behavior.
- Do inherit the light or dark `--mp-*` theme tokens together, including accent ink and focus.
- Do keep interaction targets stable and show keyboard focus even with reduced motion. Base buttons and form controls use a 44px minimum height.
- Do use the shared spring defaults of stiffness 320 and damping ratio 0.76 unless the interaction needs an override.
- Do preserve cancellation, keyboard operation and the same semantic result under reduced motion.
- Do keep text and hit targets crisp when disks or surfaces fuse.

- Don't imply a saved, uploaded or purchased result before the owning operation confirms it.
- Don't replace the exact two-disk fillet with a rounded rectangle or overlapped circles.
- Don't blur the entire brand mark or apply a gooey filter to text, icons or focus marks.
- Don't add motion to unrelated or destructive actions merely for decoration.
