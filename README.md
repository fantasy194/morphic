<img src="assets/morphic.svg" width="64" height="64" alt="">

# Morphic

**Flat, fluid interfaces for React.** Give a moving selection a shared identity, reveal a group in reading order, and roll only the digits that change.

[Playground](https://fantasy194.github.io/morphic/) · [Component directory](https://fantasy194.github.io/morphic/#/components) · [Playlist showcase](https://fantasy194.github.io/morphic/#/showcase) · [中文说明](README.zh-CN.md) · [MIT](LICENSE)

## Try Morphic Next locally

This worktree builds on v0.10.1 with 49 component entries and 107 examples. Run `npm ci` and `npm run dev`, then open the [component studio](http://127.0.0.1:5173/#/showcase/studio). Edit a playlist and change its palette, density and curve. The same input keeps its value. Select **Open in studio** on any example. **Copy preview link** preserves its presentation settings and excludes any text entered in the demo. Each reference page has an **Install** view with the shadcn command and local imports for the active example.

- **Install a package.** Run `npm pack`, install the tarball in another React app and import `@fantasy194/morphic/styles.css`. The host can keep its existing CSS toolchain.
- **Own the source.** Follow the [Registry guide](docs/registry.md). With the default dev port, run `npx shadcn@4.24.1 add http://127.0.0.1:5173/r/button.json` in an existing shadcn project.
- **Maintain the library.** See the [architecture](docs/architecture.md) and [local improvement plan](docs/rsi.md). `npm run rsi:dot` combines public GitHub evidence and local checks. Review and publication remain separate decisions.

The public site, Git and jsDelivr links below describe the tagged baseline. Use a local build for APIs introduced on this branch.

**Morphic v0.10.1** groups 103 examples under 48 component entries. [See how FieldLabel, Input and Checkbox work together](https://fantasy194.github.io/morphic/#/components/FieldLabel) in a form with keyboard navigation. [Try a loading input](https://fantasy194.github.io/morphic/#/components/Input/loading) with a moving outline and a stationary caret. In the [playground](https://fantasy194.github.io/morphic/), drag the disks into one circle and pull them apart again. Open the theme picker to see the new continuous outline around its button and panel.

For a working screen, combine [date and time fields](docs/inputs.md#calendar) with a searchable `Select` and a [paged table](docs/data.md#server-owned-pages). `SectionHeader`, `SplitPane` and `ScrollArea` take care of the surrounding layout. `MorphicChart` and `MorphicTimeline` expose the same data as observations and ordered events.

<a href="https://fantasy194.github.io/morphic/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/playground-dark.png">
    <img src="assets/playground-light.png" alt="Morphic playground with two connected disks, spring controls and live React examples" width="1200">
  </picture>
</a>

Drag the two disks apart, adjust the fillet and replay the motion. The same spring settings apply to the live controls. In the [playlist example](https://fantasy194.github.io/morphic/#/showcase), one selection moves the cover, rolls the play count and brings in the new tracks in order. [Copy the two source files](https://fantasy194.github.io/morphic/docs/composition.md).

## Fields and structured data

[Morphic Input](https://fantasy194.github.io/morphic/#/components/inputs) keeps the caret and typed text still while the background changes shape. Compare a clear action, connected search filters, tokens, a numeric stepper, validation and prompt insertion. [Read the input guide](docs/inputs.md). In the [Composer](https://fantasy194.github.io/morphic/#/components/Composer), add a line and delete it mid-transition. [Watch the field grow and settle](assets/composer-height.gif).

[Project tasks](https://fantasy194.github.io/morphic/#/components/data) is the first **Morphic Data** example. Select adjacent rows, drag a column into the grouping strip or double-click a task name to edit it. A stable row ID keeps the selection attached to the task when its position changes. [Copy the complete table](https://fantasy194.github.io/morphic/docs/data.md) or [read the data contract](docs/data.md).

[![The project task table with connected selection, progress and bulk actions](assets/project-tasks.png)](https://fantasy194.github.io/morphic/#/components/data)

The site uses the same public controls as a consuming app. Try the [component directory](https://fantasy194.github.io/morphic/#/components), [drag the two disks](https://fantasy194.github.io/morphic/#/components/FusionPair/interactive) or inspect the [code viewer](https://fantasy194.github.io/morphic/#/components/CodeBlock).

## Shape describes a relationship

Try [Select](https://fantasy194.github.io/morphic/#/components/Select) with Slow motion on, or [watch a recording](assets/select.gif). The arrow draws out the list. A traveling highlight follows focus while the check stays with the current value. Choose or cancel to fold the list back into the field.

| Relationship | Try it |
| --- | --- |
| Attraction | A [slider](https://fantasy194.github.io/morphic/#/components/Slider/magneticStop) merges with its stop, then contracts. A [drop target](https://fantasy194.github.io/morphic/#/components/GooeyDraggable) rebounds when it accepts an item. |
| Fusion | [Adjacent filters](https://fantasy194.github.io/morphic/#/components/FilterChips) form a group. [Particles](https://fantasy194.github.io/morphic/#/components/MetaballLoader) gather while work is in progress. |
| Separation | [Quick actions](https://fantasy194.github.io/morphic/#/components/Menu) fan out. A [composer](https://fantasy194.github.io/morphic/#/components/Composer) releases a send button as you type. |
| Derivation | A [notification](https://fantasy194.github.io/morphic/#/components/SourceToast) grows from its bell and returns there. |
| State transfer | [Tabs](https://fantasy194.github.io/morphic/#/components/GooeyTabs) switch panels. [Segments](https://fantasy194.github.io/morphic/#/components/RadioGroup/segmented) select a value. Both use the same expand, travel and contract motion as [shared artwork](https://fantasy194.github.io/morphic/#/components/SharedElement). |

[Compare the three transitions](assets/shared-motion.gif). Segments and tabs share a superellipse contour. Their highlights follow the track with a 4px inset at rest. The artwork keeps its own shape as it changes containers.

Press **Add reminder** again while a [single toast](https://fantasy194.github.io/morphic/#/components/SourceToast/single) is open. The capsule flexes as the update arrives. The close button and text stay in place. [Watch four arrivals](assets/source-toast.gif) or [see nine controls in motion](assets/relationships.gif).

## Tune the shape

[Watch the same controls change from rounder to squarer corners](assets/contours.gif)

In the [playground](https://fantasy194.github.io/morphic/), drag **Superellipse** or type a value into the field beside it. Watch the field itself, the renderer control and the [composer](https://fantasy194.github.io/morphic/#/components/Composer) change together. An exponent of 2 gives circular corners, 3 is the default and 5 leaves more of each side straight. Motion presets preserve the exponent.

Set `superellipse` on `MotionProvider` to coordinate a whole interface. Nested providers can change it for one part of the page. The circular ends that meet a liquid joint stay round.

Set `fusionBlur` from 0 to 10 to tune the local softness. The default is 4. Geometry, Select and Filter Chips soften the connecting arc while the two bodies stay crisp. Zero preserves the tangent arcs and turns off the speed-dependent blur on moving digits. The rest of the text, icons and hit targets stay sharp.

Adjust `--mp-feedback` on a container to scale hover and press feedback from 0 to 1.5. The default is 1. Try **Press feedback** in the playground, then press the checkbox next to it. Reduced motion keeps state and focus visible without extra compression.

Press Tab to see which control will receive the next key. On the playground, [the grips fill in and follow both disks](assets/keyboard-focus.gif) as you change the distance with the arrow keys. A soft tint follows the editable body when the send button separates. A check or the active tab stays with the chosen value. Adjust `--mp-focus-size`, `--mp-focus-span` and `--mp-focus-wash` with the [motion tokens](docs/motion.md#focus-and-selection).

## Install

### Browser with jsDelivr

[Open the audio controls](https://fantasy194.github.io/morphic/cdn.html) or [copy the standalone HTML](https://fantasy194.github.io/morphic/#/docs/cdn). The example loads [Morphic](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.10.1/cdn/morphic.js) and [its stylesheet](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.10.1/cdn/morphic.css) from the same GitHub tag. Keep the import map to share React and React DOM with the page. The [geometry and spring module](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.10.1/cdn/core.js) works on its own.

### React project with Git

Use React and React DOM 18.2+ or 19 in an ESM project. Morphic is distributed from a Git tag. Use Git, npm and Node 22.12+ with install scripts enabled to build it.

```sh
npm install git+https://github.com/fantasy194/morphic.git#v0.10.1
```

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

Import the stylesheet once. Use `onValueChange` for a preview and `onValueCommitted` to act on release or keyboard confirmation. Set `data-mp-palette="teal"` and `data-mp-theme="dark"` on `html` to theme the page and popup portals. The [eight palettes](docs/getting-started.md#theme) include Aqua and Cyan, each in light and dark mode. Use the palette icon in the playground to preview and copy the current attributes. The OS reduced-motion preference takes precedence over a provider.

## Components

Start with the action or value. For example, a form can add clearing, a second action and a filter panel to the same [Input](https://fantasy194.github.io/morphic/#/components/Input). [Switch the actions independently](https://fantasy194.github.io/morphic/#/components/Input/endAction) while keeping the draft.

For dense layouts, try the compact [Input](https://fantasy194.github.io/morphic/#/components/Input/compact), [Switch](https://fantasy194.github.io/morphic/#/components/Switch/compact) and [RadioGroup](https://fantasy194.github.io/morphic/#/components/RadioGroup/compact). Input uses `density="compact"`, leaving its native numeric `size` attribute intact. Switch, RadioGroup and SegmentedControl use `size="compact"`.

| Intent | Component and options |
| --- | --- |
| Trigger an action | `Button` sizes to its label. Add `magnetic` for attraction or `iconLabel` for an icon. `CopyButton` adds clipboard handling. |
| Edit one value | `Input` with optional `clearable`, `endAction`, `filters`, `status` and suggestions. `FieldLabel` names custom fields. |
| Choose a date or time | `Calendar` with single, range and multiple-date modes, optional seconds and quick choices |
| Edit a draft, tags or a number | `Composer` with optional `suggestions`, `LiquidTokens`, `MagneticStepper` |
| Choose or adjust | `Switch`, `Checkbox` with optional compact size, `RadioGroup` with optional `segmented`, `Select`, `FilterChips` with an applied mode, `Slider` with optional `magneticStop` |
| Navigate or reveal content | `Navigation`, `Link`, `GooeyTabs`, `Accordion`, `ContentTransition` |
| Organize a workspace | `SectionHeader`, `SplitPane`, `ScrollArea`, `ScrollEdges`, `ActivityProvider` |
| Show a temporary surface | `Menu` with optional `contextual`, `MorphingPopover`, `Dialog`, `Tooltip`, `SourceToast` |
| Explain a state or request | `Badge`, `Skeleton`, `RefreshControl`, `ErrorState`, `ToastViewport` |
| Work with structured data | `MorphicTable`, `MorphicSortButton`, `MorphicCell`, `MorphicProgress`, `MorphicPagination`, `MorphicChart`, `MorphicTimeline` |
| Present content | `Surface`, `Icon`, `Avatar`, `CodeBlock` |
| Animate relationships | `SharedElement` with `SharedLayout`, `Stagger`, `TextTransition`, `RollingNumber`, `GooeyDraggable`, `LiquidTransition`, `MetaballLoader`, `FusionPair` and interactive `FusionField` |

Earlier imports and links still work. The [component guide](docs/design-language.md#component-boundaries) explains how to choose a control and how the examples relate.

[Base UI](https://base-ui.com/react/overview/quick-start) provides unstyled interaction primitives. Morphic adds interruptible springs, place-value reels and two ways to render fusion. Two disks meet with exact circular fillets. Several moving shapes can share a bounded SVG filter while text and controls stay sharp.

The [motion guide](docs/motion.md) covers `MotionProvider`, `useMotion`, `useSpring` and `useSpringEffect`. Import geometry, spring integration and the frame scheduler from `@fantasy194/morphic/core` independently of React.

## Documentation for tools

[llms.txt](https://fantasy194.github.io/morphic/llms.txt) indexes the guides, component examples, TypeScript signatures and the task and playlist recipes. [llms-full.txt](https://fantasy194.github.io/morphic/llms-full.txt) contains them together. Both files also ship in the package. The playground and the generated guides use the same examples and declarations.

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
| `npm run build` | Typed library in `dist/`, tagged browser files in `cdn/`, generated guides and static site in `site-dist/` |
| `npm run check:cdn` | Check the local HTML with the built files and live React dependencies. Add `-- --live` after publishing the tag and site. |
| `npm run test:package` | Install the built tarball in isolated React 18 and 19 projects, type-check and server-render every example |
| `npx playwright install chromium --only-shell` | Install the headless browser for local checks |
| `npm run test:browser` | Run the browser suite against the original and React playgrounds |
| `npm pack` | Build a local tarball for an application that cannot install from Git |

Read the [getting started guide](docs/getting-started.md), [design language](docs/design-language.md), [architecture](docs/architecture.md), [test notes](docs/validation.md) and [contribution guide](CONTRIBUTING.md).

## Acknowledgements

Morphic draws design inspiration from [Liquid Glass UI](https://liquidglass.onemorethink.dev/), [Motion](https://motion.dev/), [NumberFlow](https://number-flow.barvian.me/) and [shadcn/ui](https://ui.shadcn.com/). It uses [Base UI](https://base-ui.com/) for interaction, [Tailwind CSS](https://tailwindcss.com/) and [CVA](https://cva.style/) for styling and variants, and [Lucide](https://lucide.dev/) icons. The site pairs [Manrope](https://fonts.google.com/specimen/Manrope) with [Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC).

## License

[MIT](LICENSE) © 2026 fantasy194 and Morphic contributors. Commercial use and modification are permitted under the license. See [third-party notices](THIRD_PARTY_NOTICES.md) for the libraries and fonts used in the site.
