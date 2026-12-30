# Get started with Morphic

Morphic is a set of flat, fluid React controls. Start with a single import and the stylesheet. The geometry and spring core can also be used independently of React.

## Install

### React project with npm

Use React and React DOM 18.2+ or 19 in an ESM project. Install the [published package](https://www.npmjs.com/package/@fantasy194/morphic) and import the compiled CSS once at your application entry point. The package includes TypeScript declarations.

```sh
npm install @fantasy194/morphic@0.12.0
```

```tsx
import '@fantasy194/morphic/styles.css';
```

### Try a local build

From the checkout, run `npm ci` and `npm run dev`. Open `#/components/Calendar` to try the date pill, or `#/components/data` to explore a project table and a date-filtered timeline. To use a local build from another project, run `npm pack` in the library and install the resulting `.tgz` file in the consumer. Import `@fantasy194/morphic/styles.css` once.

### Explore and customize components

Open the [component studio](https://fantasy194.github.io/morphic/#/showcase/studio) for the live composition, or choose **Open in studio** on an example. **Copy preview link** includes the selected example, palette, mode, density, curve and motion preference. Draft text, form values and the page query string stay private. For an editable copy, the **Install** tab on each component page gives the exact shadcn command for that example. See the [source registry guide](https://fantasy194.github.io/morphic/docs/registry.md) for custom aliases, snapshot checks and upgrades.

The compiled stylesheet includes prefixed component utilities and omits Tailwind preflight. Use the same components in a plain CSS application or an existing Tailwind project.

```tsx
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText, MorphicProvider } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

export function ProjectField() {
  return (
    <MorphicProvider density="compact" palette="aqua" mode="system" motion={{ superellipse: 3.5 }}>
      <InputGroup>
        <InputGroupInput label="Project name" name="project" size={24} clearable clearLabel="Clear name" />
        <InputGroupAddon align="inline-end">
          <InputGroupText>Draft</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    </MorphicProvider>
  );
}
```

`size={24}` is the native input attribute. The scoped density selects the 32px field. Use `density="default"` on an individual input or `size="default"` on a Button to opt out. A nested provider inherits unspecified settings and respects reduced motion. Selects and menus carry the source colors when they open in a portal.

### Use a host theme

A shadcn host that already defines `--background`, `--foreground`, `--primary`, `--primary-foreground`, `--popover`, `--ring` and related roles can use `<MorphicProvider palette="shadcn">` around its controls. Open the [shadcn palette example](https://fantasy194.github.io/morphic/#/components/MorphicProvider/shadcn), pick a playback mode, then switch host colors and appearance. The same selection and popup follow the controls. Set light or dark values on the host as usual. A nested named Morphic palette can opt back into its own colors.

To use Morphic's colors in **your own** Tailwind v4 utilities instead, opt into the CSS input below. It maps standard names such as `bg-primary`, `text-foreground`, `bg-card` and `border-input` to Morphic roles, and adds `h-field-sm` and `min-h-control`. Only import the second line in a toolchain where you want these utility names to use Morphic's tokens.

```css
@import "tailwindcss";
@import "@fantasy194/morphic/tailwind.css";
```

For one-off adjustments, pass host classes through `className`, or target a documented `data-slot`. `cn` resolves conflicting `mp:` utilities while preserving unprefixed host classes. The compiled sheet includes utilities used by the library and examples. Use the host's own utilities or CSS for new classes. A new class in application code cannot change a previously compiled file.

### Browser with jsDelivr

Open the [audio controls](https://fantasy194.github.io/morphic/cdn.html) or [copy the complete HTML](https://fantasy194.github.io/morphic/#/docs/cdn). Save it as an HTML file and open it in a browser with import map support. This example needs a network connection and no build step.

The [ES module](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.12.0/cdn/morphic.js) bundles Base UI and the included Lucide icons. Keep the [stylesheet](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.12.0/cdn/morphic.css) on the same GitHub tag. The import map connects `react`, `react/jsx-runtime`, `react-dom` and `react-dom/client` to the same React release. Reuse your page's existing import map if it already supplies those modules.

For geometry and springs alone, import the [core module](https://cdn.jsdelivr.net/gh/fantasy194/morphic@v0.12.0/cdn/core.js) directly. It has no React or stylesheet dependency.

### React project with Git

Use React and React DOM 18.2+ or 19 in an ESM project. Install from the Git tag using npm and Git. Node 22.12+ is recommended for the source build.

```sh
npm install git+https://github.com/fantasy194/morphic.git#v0.12.0
```

The package name in code is `@fantasy194/morphic`. For Git installs, allow npm to run the prepare script. For an offline or script-restricted application, run `npm ci` followed by `npm pack` in a trusted checkout and install the resulting `.tgz` in the application.

## Fonts and icons

Morphic uses local font families by default. To match the playground, serve Manrope for Latin and figures and Noto Sans SC for Chinese from your application. With Fontsource, install `@fontsource-variable/manrope` and `@fontsource-variable/noto-sans-sc`, then load the faces once.

```ts
import '@fontsource-variable/manrope';
import '@fontsource-variable/noto-sans-sc';
import '@fantasy194/morphic/styles.css';
```

The component stylesheet loads no font files. Override `--mp-font` on your application root for a different default. [Typography and icons](https://fantasy194.github.io/morphic/docs/design-language.md#typography-and-icons) lists the heading, control, numeric and code roles.

Choose a symbol in the [icon reference](https://fantasy194.github.io/morphic/#/components/Icon). The button carries the accessible name in the first example. The second image carries its own name.

```tsx
import { Button, Icon } from '@fantasy194/morphic';

export function Refresh({ refresh }: { refresh: () => void }) {
  return <Button iconLabel="Refresh" onClick={refresh}><Icon name="refresh-cw" /></Button>;
}

export function Ready() {
  return <Icon name="circle-check" label="Ready" />;
}
```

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

Choose one of eight built-in palettes with `data-mp-palette`. The names are `violet`, `blue`, `teal`, `aqua`, `cyan`, `amber`, `rose` and `slate`. Set `data-mp-theme` to `light` or `dark` independently. The default is light violet. Apply both to `html` for the whole page, or override either on a smaller region. Portaled controls follow the colors of their triggers.

For the bright Aqua and Cyan presets, solid primary buttons, large moving bodies and swatches use Aqua 5 (`#00E0E1`) and Cyan 6 (`#13A9BD`) in light mode. The button text uses Power Black (`#00131C`). Links and fine chart marks use deeper shades for contrast on white. Text and selection backgrounds follow the mode.

```html
<html data-mp-theme="dark" data-mp-palette="teal">
```

Use **Color theme** in the playground to compare presets and copy both attributes for the current appearance. The playground remembers the palette and can follow system brightness. The library leaves these choices to the host. Browsers without CSS `light-dark()` use the original violet pair.

For a custom palette, use `data-mp-palette="custom"` and import the library styles first. Set the pairs you want to change on that element. Put the light color first and the dark color second. Keeping them together lets a nested region switch modes even after CSS minification.

```css
[data-mp-palette="custom"] {
  --mp-accent-pair: #5a39c8, #c4afff;
  --mp-accent-ink-pair: #ffffff, #241841;
  --mp-soft-pair: #ede8ff, #3d3259;
  --mp-focus-pair: #5533bf, #d3bfff;
  --mp-motion-pair: var(--mp-accent-pair);
  --mp-motion-ink-pair: var(--mp-accent-ink-pair);
}
```

Use the resolved roles in your UI, for example `color: var(--mp-text)`. You can still override a single role directly on a control. Pair `--mp-accent` with `--mp-accent-ink` for controls and `--mp-motion` with `--mp-motion-ink` for large liquid surfaces. Use `--mp-primary` and `--mp-primary-ink` to give solid primary buttons a distinct fill and text color. Set `--mp-bg`, `--mp-panel`, `--mp-surface`, `--mp-line` and `--mp-track` for the underlying layers. Use `--mp-text` and `--mp-muted` for ink, `--mp-soft` for selection, and `--mp-focus` for the current interaction. Keep `--mp-danger` and `--mp-success` distinct from ordinary actions.

Use `--mp-floating` for menus, dialogs and suggestions. Choose a fill distinct from selected rows. A panel joined to an input or select keeps its source color. Set `--mp-floating-border` on a container to customize the solid outline, including panels opened from that container. The default mixes 23% of the palette accent into the floating fill. This replaces the `--mp-elevation` shadow setting from v0.9.

Set `--mp-stroke-width` on a host to adjust ordinary outlines and dividers together (default `1px`). Button faces, filter chips and framed surfaces follow the same width as Input and Composer. The focus mark keeps its own dimensions. Local stroke settings also follow the trigger into a portal.

As of v0.12.0, `--mp-floating-border` is an optional override. If you previously read the default border color, use `--mp-floating-outline` on the root, a palette boundary or an actual floating surface. It resolves from local colors at the point of use. Browsers without `color-mix()` use `--mp-line`. Forced colors use `CanvasText`. The computed custom property may contain a CSS expression. Apply it to a color property before reading a resolved color. For a custom surface that changes only the fill or accent below a palette boundary, compute `var(--mp-floating-border, color-mix(in srgb, var(--mp-accent) 23%, var(--mp-floating)))` on that surface.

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

Start with `<Input label="Task name" />`. Add `clearable` for clearing or `endAction={{ label: 'Add task', icon: <Icon name="plus" />, onClick: addTask }}` to offer a separate action. Try the [combined example](https://fantasy194.github.io/morphic/#/components/Input/endAction). The [input guide](https://fantasy194.github.io/morphic/docs/inputs.md) covers clear actions, search, tokens, stepping, validation and prompt insertion. Use `Select size="compact"` for a 36px picker in a dense toolbar. The default trigger is 48px tall.

[Project tasks](https://fantasy194.github.io/morphic/#/components/data) combines grouping, selection, inline editing and progress. Copy the [table recipe](https://fantasy194.github.io/morphic/docs/data.md) into your project and replace the example data and action callbacks with your own.

Change `--mp-feedback` on the document to tune visual pressure for all controls, including portaled menus. The default is `1`. Choose `0` to retain color and focus without extra compression. See the [motion tokens](https://fantasy194.github.io/morphic/docs/motion.md).

Use Tab to move through a field and its actions. The active field takes on a tint while a check or selected background stays with the saved value. Set `--mp-focus-wash` on a container to tune the tint. Use `--mp-focus-size` and `--mp-focus-span` for compact controls with a focus mark. Forced colors use a system outline.

### Compact desktop forms

For a 32px row, set `density="compact"` on Input and `size="compact"` on Switch, RadioGroup or SegmentedControl. RadioGroup supports compact sizing for both ordinary and segmented options. Omitting the prop or passing `"default"` keeps each original size. The native Input `size` remains a numeric width in characters, not a length limit. A compact switch has a 32×18px track inside a 44×32px desktop target. The target grows to 44×44px on touch-capable devices, including those with a mouse. Allow the row to grow for touch and when several input actions wrap.

Try the compact [Input](https://fantasy194.github.io/morphic/#/components/Input/compact), [Switch](https://fantasy194.github.io/morphic/#/components/Switch/compact) and [RadioGroup](https://fantasy194.github.io/morphic/#/components/RadioGroup/compact) examples.

```tsx
import { Input, SegmentedControl, Switch } from '@fantasy194/morphic';
import '@fantasy194/morphic/styles.css';

export function CompactControls() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <Input density="compact" type="search" label="Search" hideLabel size={18} clearable />
      <Switch size="compact" label="Enabled" />
      <SegmentedControl
        size="compact"
        label="View"
        items={[{ value: 'list', label: 'List' }, { value: 'grid', label: 'Grid' }]}
      />
    </div>
  );
}
```

## A date filter

```tsx
import { useState } from 'react';
import { Calendar, type CalendarRange } from '@fantasy194/morphic';

export function DateFilter() {
  const [range, setRange] = useState<CalendarRange | null>(null);
  return (
    <Calendar
      label="Report dates"
      mode="range"
      value={range}
      onValueChange={setRange}
      name={['from', 'to']}
      maxDays={31}
      disableFuture
      quickSelect
      clearable
      confirm
    />
  );
}
```

Use `type="datetime"` for local dates with clocks, or `type="time"` for a time on a single day. Use `mode="multiple"` for separate dates. Each mode shares the same bounds and validation with its shortcuts. See the [calendar guide](https://fantasy194.github.io/morphic/docs/inputs.md#calendar) for the exact value formats.

## A retained workspace

Use `GooeyTabs keepMounted` to preserve a draft while switching tabs. `SplitPane secondaryOpen={false}` likewise retains a hidden detail panel. Both expose inactivity to children through `usePageActivity()`, which also tracks document visibility. Supply `ActivityProvider active={active}` for an application-owned region. Use the hook to guard a polling effect and return its cleanup function. `RefreshControl` respects the same signal. Its owner starts requests and supplies confirmed timestamps and failures.

Use `ScrollArea` when the component owns the scroll container. Set `bordered` and an optional `radius` on `ScrollArea` or `SplitPane` for a frame that follows the local superellipse. The viewport is a Tab stop by default. For a list of links or a keyboard-navigable picker, set `viewportProps={{ tabIndex: -1 }}` when the children already provide keyboard access to all content. Use `ScrollEdges` on an existing viewport with its sticky header and footer.

Both components soften only edges with more content. Each band grows with the distance scrolled, up to `--mp-scroll-edge-size` (default `32px`) or a quarter of the usable viewport, whichever is smaller. Sticky controls and scrollbars stay clear. The fade uses the nearest backing color. For a gradient or image, set `--mp-scroll-edge-color` to a solid color on the frame. It also supplies the background of the built-in sticky slots.

See [Surface with a list header](https://fantasy194.github.io/morphic/#/components/Surface/heading) for `SectionHeader` with a live count and a wrapping action. A `Tooltip` can describe a clipped label or image on hover and focus. Put interactive preview content in a `Dialog` or `MorphingPopover`.

For a short edit, give `MorphingPopover` a `title`, `width="trigger"` and an `initialFocusRef` to the field. Use `width="content"` for a compact list or give it a pixel width and optional `minWidth`. The panel follows its trigger and fits the available viewport. Set `side="top"` to prefer the space above. Set `gap={8}` for a separate floating editor. The default zero gap joins the two surfaces. Keep a draft while it is open and commit it on form submission. Try the anchored editor at `#/components/MorphingPopover/editor`.

For a sidebar, try `#/components/MorphingPopover/side`. Pass an `Icon` as the trigger with a descriptive `triggerLabel` and `triggerSize={34}` for a square button. Set `side="right"`, `align="start"` and `width={268}` to align the top edges. On either physical side, `center` aligns the centers and `end` aligns the bottom edges. The panel can shift vertically, flip to the opposite side or narrow to fit. When neither side has room for a heading, the panel can open above or below the button. Pair `width="trigger"` with a readable `minWidth` for small triggers. The defaults remain `side="bottom"`, `align="end"` and `gap={0}`.

## Loading and notifications

Use `LoadingIndicator` for a task of unknown duration. The compact ring fits a row or an inline action. Set `variant="liquid"` for a larger region. Both pause in an inactive workspace. Give a standalone status a localized `label`. Use `label={null}` when the same event is already announced. `Button loading` and `Switch loading` use the compact presentation internally.

Use [Source Toast](https://fantasy194.github.io/morphic/#/components/SourceToast) when messages share a visible origin. Pass `items` to keep a stack, or `title` for a single updating message. A stack accepts a host-owned list or the optional `createToastStore` queue. Use one renderer per list. `ToastViewport` accepts the same list for notifications without an on-page source.

```tsx
import { useState } from 'react';
import { createToastStore, SourceToast, useToastItems } from '@fantasy194/morphic';

function Notifications() {
  const [store] = useState(() => createToastStore({ limit: 4, duration: 6000 }));
  const items = useToastItems(store);
  return (
    <SourceToast
      items={items}
      onSourcePress={() => store.push({ title: 'Preview reminder' })}
      sourceLabel="Add reminder"
      onDismiss={store.dismiss}
      onDismissAll={() => store.dismiss()}
      maxVisible={3}
    />
  );
}
```

Use a stable ID for each message. Visible notifications pause on focus and hover. Messages waiting for space do not expire in the queue. `duration: 0` keeps a message until it is dismissed or displaced by the store limit. Push a success notification only after the operation completes.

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
