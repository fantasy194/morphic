# Get started with Morphic

Morphic is a set of flat, fluid React controls. Start with a single import and the stylesheet. The geometry and spring core can also be used independently of React.

## Install

### Browser with jsDelivr

Open the [audio controls](https://fantasy194.github.io/morphic/cdn.html) or [copy the complete HTML](https://fantasy194.github.io/morphic/#/docs/cdn). Save it as an HTML file and open it in a browser with import map support. This example needs a network connection and no build step.

The [ES module](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.7.2/cdn/morphic.js) bundles Base UI. Keep the [stylesheet](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.7.2/cdn/morphic.css) on the same GitHub tag. The import map connects `react`, `react/jsx-runtime`, `react-dom` and `react-dom/client` to the same React release. Reuse your page's existing import map if it already supplies those modules.

For geometry and springs alone, import the [core module](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.7.2/cdn/core.js) directly. It has no React or stylesheet dependency.

### React project with Git

Use React and React DOM 18.2+ or 19 in an ESM project. Install from the Git tag using npm and Git. Node 22.12+ is recommended for the source build.

```sh
npm install git+https://github.com/fantasy194/morphic.git#v0.7.2
```

The package name in code is `@fantasy194/morphic`. It is installed from this repository and has not been published on the npm registry. npm must be allowed to run the Git dependency's prepare script. For an offline or script-restricted application, run `npm ci` followed by `npm pack` in a trusted checkout and install the resulting `.tgz` in the application.

## A controlled slider

```tsx
'use client';

import { useState } from 'react';
import { MotionProvider, RollingNumber, Slider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

export default function Level() {
  const [level, setLevel] = useState(85);
  return (
    <MotionProvider stiffness={320} damping={0.76} fusionBlur={4}>
      <Slider
        magneticStop
        label="Intensity"
        value={level}
        onValueChange={setLevel}
        formatValue={value => <RollingNumber value={value} suffix="%" />}
      />
    </MotionProvider>
  );
}
```

Import the CSS once at the application entry point. The provider is optional. Omit `magneticStop` for a compact slider. Both presentations use the same step values. If `step` does not divide the range evenly, the stop selects the last reachable step. Use `onValueChange` for a live preview and `onValueCommitted` for release or keyboard commits. Confirm successful work in application state before showing completion. In React Server Components projects, put interactive state and callbacks inside a client component.

## Theme

Choose one of six built-in palettes with `data-mp-palette`. The names are `violet`, `blue`, `teal`, `amber`, `rose` and `slate`. Set `data-mp-theme` to `light` or `dark` independently. The default is light violet. Apply both to `html` for the whole page, or override either on a smaller region. Portaled controls follow the colors of their triggers.

```html
<html data-mp-theme="dark" data-mp-palette="teal">
```

Use **Color theme** in the playground to compare presets and copy both attributes for the current appearance. The playground remembers the palette and can follow system brightness. The library leaves these choices to the host. Browsers without CSS `light-dark()` use the original violet pair.

For a custom palette, use `data-mp-palette="custom"` and import the library styles first. Override the roles you need. Each pair supplies a light value followed by a dark one.

```css
[data-mp-palette="custom"] {
  --mp-accent: light-dark(#5a39c8, #c4afff);
  --mp-accent-ink: light-dark(#ffffff, #241841);
  --mp-soft: light-dark(#ede8ff, #3d3259);
  --mp-focus: light-dark(#5533bf, #d3bfff);
  --mp-motion: var(--mp-accent);
  --mp-motion-ink: var(--mp-accent-ink);
}
```

Pair `--mp-accent` with `--mp-accent-ink` for controls and `--mp-motion` with `--mp-motion-ink` for large liquid surfaces. Set `--mp-bg`, `--mp-panel`, `--mp-surface`, `--mp-line` and `--mp-track` for the underlying layers. Use `--mp-text` and `--mp-muted` for ink, `--mp-soft` for selection, and `--mp-focus` for the current interaction. Keep `--mp-danger` and `--mp-success` distinct from ordinary actions.

Use `--mp-floating` for menus, dialogs and suggestions. Choose a fill distinct from selected rows. A panel joined to an input or a select keeps its source color. To soften the shadows, set `--mp-elevation: 0.7` on a container. The default is `1`. Use `0` to turn them off, including in menus opened from that container.

Wrap a form in `<MotionProvider superellipse={3.5}>` to apply a common corner profile. The exponent ranges from 2 to 5 and defaults to 3. Use the [motion guide](https://fantasy194.github.io/morphic/docs/motion.md) to compare that setting with the fillet radius and joint softness.

## A list that grows from its field

The field owns the current value. The highlight can move independently until the user confirms an option. The accessible name comes from `label`, and the native form field uses `name`.

```tsx
import { Select } from '@fantasy194/morphic';

export function Output() {
  return (
    <Select label="Output" name="device" defaultValue="speakers" items={[
      { value: 'speakers', label: 'Speakers' },
      { value: 'headphones', label: 'Headphones' },
    ]} />
  );
}
```

Open with Enter, move with the arrows, confirm with Enter or cancel with Escape. Disabled options may receive focus for discovery. Provide `icon` on an item for a decorative glyph. Keep the text label for typeahead and assistive technology.

## Fields and tables

Start with `<Input label="Task name" />`. Add `clearable` for clearing or `endAction={{ label: 'Add task', icon: '+', onClick: addTask }}` to offer a separate action. Try the [combined example](https://fantasy194.github.io/morphic/#/components/Input/endAction). The [input guide](https://fantasy194.github.io/morphic/docs/inputs.md) covers clear actions, search, tokens, stepping, validation and prompt insertion. Use `Select size="compact"` for a 36px picker in a dense toolbar. The default trigger is 48px tall.

[Project tasks](https://fantasy194.github.io/morphic/#/components/data) combines grouping, selection, inline editing and progress. Copy the [table recipe](https://fantasy194.github.io/morphic/docs/data.md) into your project and replace the example data and action callbacks with your own.

Change `--mp-feedback` on the document to tune visual pressure for all controls, including portaled menus. The default is `1`. Choose `0` to retain color and focus without extra compression. See the [motion tokens](https://fantasy194.github.io/morphic/docs/motion.md).

Use Tab to move through a field and its actions. The active field takes on a tint while a check or selected background stays with the saved value. Set `--mp-focus-wash` on a container to tune the tint. Use `--mp-focus-size` and `--mp-focus-span` for compact controls with a focus mark. Forced colors use a system outline.

## Choosing a pattern

- Use `Composer` for multiline drafts. Add `suggestions` to insert a prompt. Return a promise from `onSend` and reject it on error to retain the draft. Supply your own attachment or voice handlers when available.
- Use `FilterChips` for independently pressed filters. Use `variant="applied"` for conditions that can be removed.
- Use `SourceToast` for a message with a persistent origin. A title or description change restarts its timer and sends a small wave through the open capsule. Change `notificationKey` to repeat identical messages. Set `ripple={false}` to suppress the surrounding wave.
- Use `GooeyTabs` to change panels and `RadioGroup segmented` to change one setting.
- Use `SharedLayout` with `SharedElement` when a visual identity moves. Keep buttons and hit targets stable.
- Use `Stagger` to introduce related items. Give each item a stable key.
- Use `RollingNumber` to show a changing measurement. Use an explicit locale on both server and client.
- Use `Button` for routine actions. Add `magnetic` for an emphasized target or `iconLabel` to name an icon button.
- The operating system's reduced-motion preference is respected automatically and reacts to changes.

The original standalone HTML remains usable without installing any packages. The React controls do not load that HTML, make requests, or load external fonts.
