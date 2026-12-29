# Contributing

Start with `npm ci` and `npm run dev`. Read the [design language](docs/design-language.md) and [architecture](docs/architecture.md) before adding motion.

## A useful change

Describe the state or relationship the user needs to see. Include a small example and explain what happens on interruption, cancellation and reduced motion. Keep a focusable target stable while its decoration moves. A controlled value can change only when its owner accepts the update.

Apply the [Morphic design test](AGENTS.md#why-morphic-exists) to every visible change, including examples and site controls. Show the task before and after the change, what stays still and what a person can undo. Describe the information each effect communicates. Reuse a composition when the existing controls already own the interaction.

Add new examples to the [catalog](site/catalog.json) under the control that owns the task. Provide an English description, a Chinese description and a runnable example. See the [handoff](docs/handoff.md) for the full checklist.

Use the public `@fantasy194/morphic` components for the site, examples, recipes and snippets. For example, compose a labelled form with `FieldLabel`, `Input` and `Checkbox`. Keep HTML form structure and the native semantics inside each control. If a use case needs a new size or behavior, extend the shared component so consumers can use it too. Run `node --test tests/site-components.test.mjs` to check for raw controls, browser hints and private imports.

## Before opening a pull request

```sh
npm run build
npm test
npx playwright install chromium --only-shell
npm run test:browser
npm run test:package
```

Commit regenerated `llms.txt` and `llms-full.txt` when an API, guide or example changes. Commit the three generated files in `cdn/` when they change. jsDelivr serves these exact files from GitHub tags. Run `npm run check:cdn` to try the HTML example with local Morphic files and live React dependencies. Keep private reference images, credentials, `dist/`, `site-dist/` and local browser reports out of the repository. The original `index.html` is the standalone reference.

For interaction changes, include the tested browsers, viewport sizes, themes and any untested cases. A recording of the relevant state change is helpful. For a bug, include the shortest reproduction you have, the version, expected behavior and actual result.
