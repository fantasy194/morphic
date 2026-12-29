# Source registry

Open the [shadcn setup guide](https://fantasy194.github.io/morphic/#/docs/registry) or choose **Install** on any example. The full index is available at `https://fantasy194.github.io/morphic/r/registry.json`. Each item copies its React/TypeScript source, required modules and the compiled Morphic stylesheet. The host supplies React and React DOM. The CLI installs the other npm dependencies required by those files. Geometry, physics and scheduling are also available as a separate `core` entry.

Run these commands in a project configured for shadcn.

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
import { MorphicProvider } from '@/components/ui/morphic/provider';
import { Input } from '@/components/ui/morphic/input';
import { Button } from '@/components/ui/morphic/button';

export default function Search() {
  return (
    <MorphicProvider palette="shadcn" density="compact">
      <form role="search" className="flex items-end gap-2">
        <Input name="q" type="search" label="Search" />
        <Button type="submit">Search</Button>
      </form>
    </MorphicProvider>
  );
}
```

For geometry and motion math alone, install `@morphic/core` and import `fillet` from `@/components/ui/morphic/core`. This entry has no CSS or React dependency. Component entry files import the same local `morphic/styles.css`, so the host's build must handle CSS imports. This is the library's compiled stylesheet, including prefixed `mp:` utilities, without Tailwind preflight; it does not require the consumer to scan Morphic's source or compile Tailwind to obtain those styles. The registry does not edit the host's theme or global CSS configuration. Morphic tokens use `--mp-*` names, and `[data-mp-theme]` and `[data-mp-palette]` scope explicit appearance choices.

Public entrypoints are under `morphic/`; the editable source modules they share are under `morphic/_src/`. The generator follows actual relative TypeScript imports and exports, including type-only dependencies. A Button does not copy the entire library. Each URL contains its complete dependency closure so it can be mirrored without rewriting dependency URLs. Common files have the same target and content across entries. When a shared file has been edited, the CLI asks whether to overwrite it; choose **No** to keep the edit. This prompt can still appear with `--yes`. Review changes before using `--overwrite`.

## Check installed source consistency

Every item includes `.registry/<entry>.json` and a read-only `.registry/audit.mjs`. The entry manifest records its source and stylesheet fingerprints and a shared snapshot identifier. `r/provenance.json` lists the inputs, declared package version, dependency ranges and entries for the whole generated snapshot. The declared version comes from the local package; it does not assert that a Git tag, CDN file or release exists. The fingerprints diagnose consistency and are not a signature or proof of origin. The audit checks copied files, not the consumer's installed npm or React versions; use the consumer's package manager and lockfile to check those.

Run the installed auditor at the path selected by the host's `aliases.ui`:

```sh
node src/components/ui/morphic/.registry/audit.mjs
# For aliases.ui = @/design-system/widgets:
node src/design-system/widgets/morphic/.registry/audit.mjs
```

Use `--json` for a machine-readable report. The audit does not write or delete files. `consistent` means the recorded entries share one snapshot and their installed source matches. `review` lists local edits, unverified files or user-added files; these are not overwritten and do not cause a failure by default. `mixed` reports more than one snapshot or incompatible fingerprints for a shared path. `incomplete` identifies missing files or invalid manifests, `legacy` identifies entries from a registry without manifests, and `empty` means there is no installation to inspect. These last four statuses exit with code 1; `--strict` also makes `review` fail. An invalid command exits with code 2.

shadcn can reformat installed code, so TypeScript and JavaScript are compared using a comment-free TypeScript syntax print rather than raw whitespace. Compiler directive text such as `@ts-ignore` and triple-slash references is checked separately; ordinary comments and formatting do not trigger an edit report. This is not a proof of semantic equivalence; review directive placement and local edits. An intentionally changed implementation is reported as an edit, not replaced. If TypeScript is unavailable, or the host's TypeScript version gives a different printer result, the audit reports an uncertain comparison instead of claiming a conflict. Raw hashes remain in the manifest. For an older installation without an audit tool, run this repository's copy with `node scripts/registry-audit.mjs --morphic-dir <path-to-installed-morphic>`.

Before upgrading, save the host's edits and inspect the installed entry manifests. Select all needed entries from one saved registry snapshot, verify their `meta.morphic.snapshot` values agree, and add them together. Review each overwrite prompt rather than automatically replacing shared files. Then run the auditor again. Old entries or `_src` modules may remain after a directory move; check the host's imports before manually migrating or removing them. Installing a new component beside an old provider can otherwise create separate motion contexts. The tool only reports these conditions and never performs a migration.

For example, after saving the selected JSON files from the same generated snapshot, install the group from those local files:

```sh
npx shadcn@4.24.1 add ./morphic-snapshot/button.json ./morphic-snapshot/input.json
```

## Build and verify

From this repository, run `npm run build:lib` followed by `node scripts/registry.mjs`. This produces the generated, ignored `site/public/r/*.json`; the site build copies them to the served `r/` directory. Run `npm run dev` and add `http://127.0.0.1:5173/r/button.json` in a separate configured shadcn consumer to preview the generated item locally. The generated JSON is not a published endpoint until the site itself is deployed.

`node --test tests/registry.test.mjs` checks the catalog, copied source, example imports, shared targets, and stylesheet without network access. `npm run test:registry` creates an isolated Vite/Tailwind project under `.local/`, obtains the pinned shadcn CLI, installs multiple entries from a local HTTP server under a nested path, and verifies compilation, interaction, shared-file edits and host styles. Its temporary configuration leaves shadcn's optional `baseColor` empty so the CLI does not fetch an unrelated color palette; Morphic's compiled CSS does not depend on that palette. This does not change a consumer's configuration. The test needs npm network access and a Playwright Chromium installation; it does not publish or modify another application.
