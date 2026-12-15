# Get started with Morphic

Morphic is a set of flat, fluid React controls. Start with a single import and the stylesheet. The geometry and spring core can also be used independently of React.

## Install

Use React and React DOM 18.2+ or 19 in an ESM project. Install from the Git tag using npm and Git. Node 22.12+ is recommended for the source build.

```sh
npm install git+https://github.com/fantasy194/morphic.git#v0.5.0
```

The package name in code is `@fantasy194/morphic`. It is installed from this repository and has not been published on the npm registry. npm must be allowed to run the Git dependency's prepare script. For an offline or script-restricted application, run `npm ci` followed by `npm pack` in a trusted checkout and install the resulting `.tgz` in the application.

## A controlled slider

```tsx
'use client';

import { useState } from 'react';
import { LiquidSlider, MotionProvider, RollingNumber } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

export default function Level() {
  const [level, setLevel] = useState(85);
  return (
    <MotionProvider stiffness={320} damping={0.76} fusionBlur={4}>
      <LiquidSlider
        label="Intensity"
        value={level}
        onValueChange={setLevel}
        formatValue={value => <RollingNumber value={value} suffix="%" />}
      />
    </MotionProvider>
  );
}
```

Import the CSS once at the application entry point. The provider is optional. Use `onValueChange` for a live preview and `onValueCommitted` for release or keyboard commits. Confirm successful work in application state before showing completion. In React Server Components projects, put interactive state and callbacks inside a client component.

## Theme

The stylesheet supplies light tokens by default. Set `data-mp-theme="dark"` or `data-mp-theme="light"` on `html` to theme the whole page, including popups portaled to the document body. A nested attribute only affects descendants of that element. The library does not change the page background or reset global typography.

```css
:root[data-mp-theme="light"] {
  --mp-accent: #5a39c8;
  --mp-accent-ink: #ffffff;
  --mp-radius: 14px;
  --mp-font: system-ui, sans-serif;
}
```

Pair `--mp-accent` with `--mp-accent-ink` for readable labels. Other tokens include `--mp-bg`, `--mp-panel`, `--mp-surface`, `--mp-line`, `--mp-track`, `--mp-text`, `--mp-muted`, `--mp-soft`, `--mp-focus` and `--mp-danger`.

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

Try [Morphic Input](https://fantasy194.github.io/morphic/#/components/inputs) for six ways to extend a native field. The [input guide](https://fantasy194.github.io/morphic/docs/inputs.md) covers clear actions, search, tokens, stepping, validation and prompt insertion. Use `Select size="compact"` for a 36px picker in a dense toolbar. The default trigger is 48px tall.

[Project tasks](https://fantasy194.github.io/morphic/#/components/data) combines grouping, selection, inline editing and progress. Copy the [table recipe](https://fantasy194.github.io/morphic/docs/data.md) into your project and replace the example data and action callbacks with your own.

Change `--mp-feedback` on the document to tune visual pressure for all controls, including portaled menus. The default is `1`. Choose `0` to retain color and focus without extra compression. See the [motion tokens](https://fantasy194.github.io/morphic/docs/motion.md).

Use Tab to move through a field and its actions. A short mark follows focus, while a check or the selected background stays with the saved value. Set `--mp-focus-size`, `--mp-focus-span` and `--mp-focus-wash` on a container to adjust the mark and field tint. Forced colors use a system outline.

## Choosing a pattern

- Use `ChatComposer` for multiline drafts. Return a promise from `onSend` and reject it on error to retain the draft. Supply your own attachment or voice handlers when available.
- Use `FilterChips` for independently pressed filters. Serialize the selected values in the host form when needed.
- Use `SourceToast` for a message with a persistent origin. A title or description change restarts its timer and sends a small wave through the open capsule. Change `notificationKey` to repeat identical messages. Set `ripple={false}` to suppress the surrounding wave.
- Use `GooeyTabs` to change panels and `SegmentedControl` to change a setting.
- Use `SharedLayout` with `SharedElement` when a visual identity moves. Keep buttons and hit targets stable.
- Use `Stagger` to introduce related items. Give each item a stable key.
- Use `RollingNumber` to show a changing measurement. Use an explicit locale on both server and client.
- Use a native or Morphic `Button` for routine actions. Reserve magnetism and fusion for a real relationship.
- The operating system's reduced-motion preference is respected automatically and reacts to changes.

The original standalone HTML remains usable without installing any packages. The React controls do not load that HTML, make requests, or load external fonts.
