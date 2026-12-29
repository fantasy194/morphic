# Source registry

Morphic also ships an editable [shadcn registry](https://fantasy194.github.io/morphic/r/registry.json). It distributes the React/TypeScript implementation, its required internal modules, and the compiled Morphic stylesheet into the consuming project. React and React DOM are supplied by the host; the CLI installs the other npm dependencies required by the selected source files. The framework-independent geometry, physics and scheduling remain available as a separate `core` entry.

Add a component directly by URL, including when previewing a registry from a different origin or subpath:

```sh
npx shadcn@4.24.1 add https://fantasy194.github.io/morphic/r/button.json
npx shadcn@4.24.1 add https://fantasy194.github.io/morphic/r/input.json https://fantasy194.github.io/morphic/r/switch.json
```

Alternatively, add the namespace to the consuming project's `components.json`:

```json
{
  "registries": {
    "@morphic": "https://fantasy194.github.io/morphic/r/{name}.json"
  }
}
```

Merge this property into the existing `components.json`; do not replace its aliases or Tailwind configuration. Then run `npx shadcn@4.24.1 add @morphic/button @morphic/input @morphic/switch @morphic/input-group @morphic/provider`. See `registry.json` for all available entry names. Each exported runtime component or helper has a kebab-case entry; `provider`, `motion` and `core` are convenient shared entries. Catalog families and legacy exported names are retained.

The generated `r/examples.json` maps each catalog example name to `{ items, source }`. `items` lists the registry entries used by that example; `source` is its TSX with the Morphic imports rewritten to the default `@/components/ui/morphic/` aliases. For example, `InputGroup` installs `button`, `icon`, `input-group` and `switch`, while the group's subcomponents share one entry. A host with a different `aliases.ui` value should adjust the import paths in the copied source. The generator rejects unknown or unsupported imports instead of emitting an incomplete example.

The CLI uses the project's `aliases.ui` setting. With the usual `@/components/ui` alias, usage looks like:

```tsx
import { Button } from '@/components/ui/morphic/button';
import { Input } from '@/components/ui/morphic/input';
import { Switch } from '@/components/ui/morphic/switch';
import { MorphicProvider } from '@/components/ui/morphic/provider';
import { fillet } from '@/components/ui/morphic/core';

export function Example() {
  return (
    <MorphicProvider>
      <Input density="compact" aria-label="Name" />
      <Switch size="compact" aria-label="Enabled" />
      <Button>Save</Button>
    </MorphicProvider>
  );
}
```

The `core` entry has no CSS or React dependency; import its functions independently. Component entry files import the same local `morphic/styles.css`, so the host's build must handle CSS imports. This is the library's compiled stylesheet, including prefixed `mp:` utilities, without Tailwind preflight; it does not require the consumer to scan Morphic's source or compile Tailwind to obtain those styles. The registry does not edit the host's theme or global CSS configuration. Morphic tokens use `--mp-*` names, and `[data-mp-theme]` and `[data-mp-palette]` scope explicit appearance choices.

Public entrypoints are under `morphic/`; the editable source modules they share are under `morphic/_src/`. The generator follows actual relative TypeScript imports and exports, including type-only dependencies. A Button does not copy the entire library. Each URL contains its complete dependency closure so it can be mirrored without rewriting dependency URLs. Common files have the same target and content across entries. When a shared file has been edited, the CLI asks whether to overwrite it; choose **No** to keep the edit. This prompt can still appear with `--yes`. Review changes before using `--overwrite`.

## Build and verify

From this repository, run `npm run build:lib` followed by `node scripts/registry.mjs`. This produces the generated, ignored `site/public/r/*.json`; the site build copies them to the served `r/` directory. Run `npm run dev` and add `http://127.0.0.1:5173/r/button.json` in a separate configured shadcn consumer to preview the generated item locally. The generated JSON is not a published endpoint until the site itself is deployed.

`node --test tests/registry.test.mjs` checks the catalog, copied source, example imports, shared targets, and stylesheet without network access. `npm run test:registry` creates an isolated Vite/Tailwind project under `.local/`, obtains the pinned shadcn CLI, installs multiple entries from a local HTTP server under a nested path, and verifies compilation, interaction, shared-file edits and host styles. This test needs npm network access and a Playwright Chromium installation; it does not publish or modify another application.
