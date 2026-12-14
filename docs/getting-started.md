# Get started with Morphic

Morphic is a set of flat, fluid React controls. Start with a single import and the stylesheet. The geometry and spring core can also be used independently of React.

## Install

Use React and React DOM 18.2+ or 19 in an ESM project. For this first release, install from the Git tag using npm and Git. Node 22.12+ is recommended for the source build.

```sh
npm install git+https://github.com/fantasy194/morphic.git#v0.2.0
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
    <MotionProvider stiffness={320} damping={0.76}>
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

## Choosing a pattern

- Use `GooeyTabs` to change panels and `SegmentedControl` to change a setting.
- Use `SharedLayout` with `SharedElement` when a visual identity moves. Keep buttons and hit targets stable.
- Use `Stagger` to introduce related items. Give each item a stable key.
- Use `RollingNumber` to show a changing measurement. Use an explicit locale on both server and client.
- Use a native or Morphic `Button` for routine actions. Reserve magnetism and fusion for a real relationship.
- The operating system's reduced-motion preference is respected automatically and reacts to changes.

The original standalone HTML remains usable without installing any packages. The React controls do not load that HTML, make requests, or load external fonts.
