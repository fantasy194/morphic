<img src="assets/morphic.svg" width="64" height="64" alt="">

# Morphic

**Flat, fluid interfaces for React.** Give a moving selection a shared identity, reveal a group in reading order, and roll only the digits that change.

[Playground](https://fantasy194.github.io/morphic/) · [20 interactive examples](https://fantasy194.github.io/morphic/#/components/LiquidSlider) · [Playlist showcase](https://fantasy194.github.io/morphic/#/showcase) · [中文说明](README.zh-CN.md) · [MIT](LICENSE)

<a href="https://fantasy194.github.io/morphic/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/playground-dark.png">
    <img src="assets/playground-light.png" alt="Morphic playground with two connected disks, spring controls and live React examples" width="1200">
  </picture>
</a>

Drag the two disks apart, adjust the fillet and replay the motion. The same spring settings apply to the live controls. In the [playlist example](https://fantasy194.github.io/morphic/#/showcase), one selection moves the cover, rolls the play count and brings in the new tracks in order. [Copy the two source files](https://fantasy194.github.io/morphic/docs/composition.md).

## Install

Use React and React DOM 18.2+ or 19 in an ESM project. This MVP is distributed from a Git tag. Use Git, npm and Node 22.12+ with install scripts enabled to build it.

```sh
npm install git+https://github.com/fantasy194/morphic.git#v0.2.0
```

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

Import the stylesheet once. Use `onValueChange` for a preview and `onValueCommitted` to act on release or keyboard confirmation. Place `data-mp-theme="dark"` on `html` to theme the entire page, including popup portals. The OS reduced-motion preference takes precedence over a provider.

## Components

| Family | Public examples |
| --- | --- |
| Motion | `SharedElement` with `SharedLayout`, `Stagger`, `RollingNumber`, `GooeyDraggable`, `LiquidTransition`, `MetaballLoader` |
| Inputs and actions | `Button`, `MagneticButton`, `Input`, `Switch`, `Checkbox`, `RadioGroup`, `Select`, `LiquidSlider` |
| Navigation | `SegmentedControl`, `GooeyTabs`, `Accordion` |
| Overlays | `LiquidMenu`, `MorphingPopover`, `Dialog` |

[Base UI](https://base-ui.com/react/overview/quick-start) provides unstyled interaction primitives. Morphic adds interruptible springs, place-value reels and two ways to render fusion. Two disks meet with exact circular fillets. Several moving shapes can share a bounded SVG filter while text and controls stay sharp.

The [motion guide](docs/motion.md) covers `MotionProvider`, `useMotion`, `useSpring` and `useSpringEffect`. Import geometry, spring integration and the frame scheduler from `@fantasy194/morphic/core` independently of React.

## Documentation for tools

[llms.txt](https://fantasy194.github.io/morphic/llms.txt) indexes the guides, component examples, TypeScript signatures and playlist recipe. [llms-full.txt](https://fantasy194.github.io/morphic/llms-full.txt) contains them together. Both files also ship in the package. The playground and the generated guides use the same examples and declarations.

## Develop

```sh
git clone https://github.com/fantasy194/morphic.git
cd morphic
npm ci
npm run dev
```

Open [127.0.0.1:5173](http://127.0.0.1:5173). The [original HTML](index.html) also works offline with no install.

| Command | Result |
| --- | --- |
| `npm test` | Original demo, geometry, springs, SSR, exported API and documentation checks |
| `npm run build` | Typed library in `dist/`, generated guides and static site in `site-dist/` |
| `npm run test:package` | Install the built tarball in isolated React 18 and 19 projects, type-check and server-render every example |
| `npx playwright install chromium --only-shell` | Install the headless browser for local checks |
| `npm run test:browser` | Run the browser suite against the original and React playgrounds |
| `npm pack` | Build a local tarball for an application that cannot install from Git |

Read the [getting started guide](docs/getting-started.md), [design language](docs/design-language.md), [architecture](docs/architecture.md), [test notes](docs/validation.md) and [contribution guide](CONTRIBUTING.md).

## License

[MIT](LICENSE) © 2026 fantasy194 and Morphic contributors. Commercial use and modification are permitted under the license. See [third-party notices](THIRD_PARTY_NOTICES.md) for the libraries and font used in the site.
