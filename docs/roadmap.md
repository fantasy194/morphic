# Roadmap

## Ongoing verification

Check scoped tokens, the [editable registry](registry.md), component composition and the studio against each tagged release. For each proposed change, link a real interaction to a reproduction, a scoped patch and an independent review. The [local improvement plan](rsi.md) describes how Dot collects evidence, how maintainers verify it and when to roll back.

## Current

v0.12.1 aligns [editable cells](https://fantasy194.github.io/morphic/#/components/MorphicCell) with their column headings. [Scroll cues](https://fantasy194.github.io/morphic/#/components/ScrollArea) blend into the surrounding surface as content leaves view. Buttons, chips and panels share the input contour weight at fractional display scales.

v0.12.0 introduced the typed React package, a [component studio](https://fantasy194.github.io/morphic/#/showcase/studio), prefixed Tailwind output and editable shadcn files. Workspace examples share a corner profile and the [list header](https://fantasy194.github.io/morphic/#/components/Surface/heading) demonstrates a live count.

v0.11.0 lets a [popover](https://fantasy194.github.io/morphic/#/components/MorphingPopover/side) open to the left or right of a square icon button. The outline follows the panel when it flips. Wide search fields keep the clear icon and pointer target centered on the moving end cap.

v0.10.1 brings the site and copyable examples onto the same public components. The FieldLabel example combines Input and Checkbox. Searchable Select, calendar actions and table hints share the same compact controls and tooltips used across the site.

v0.10.0 adds [pending input feedback](inputs.md#loading-while-editing) and solid, palette-aware outlines for floating panels. Compact Input, Switch and RadioGroup presentations support dense forms. The playground allows the two disks to become one and the component sidebar leaves room for selection travel.

v0.9.0 adds Aqua and Cyan to the [theme picker](getting-started.md#theme) in light and dark modes. It unifies the calendar examples, adds stacked notifications to Source Toast and gives short status labels the same size animation as buttons. The directory includes a searchable icon reference. Charts adapt their ticks to the available space and timelines reveal new events from the rail.

v0.8.0 adds a calendar, charts, timelines, accessible feedback, navigation and resizable panels. It extends the existing form and table APIs with searchable selection, asynchronous options and server-owned pages.

v0.7.2 makes the first Shift+F10 and right-click available as soon as a contextual menu's target appears.

v0.7.1 adds a [browser example](cdn.html) using the modules and stylesheet from a GitHub tag. Menus, dialogs and suggestions use a dedicated floating color. Connected panels preserve their source color and share elevation settings.

Single-value editing, messaging, commands and selection use shared state and configurable material. A change in button content can resize the surface smoothly. The playground, component directory and project task table use these public options.

The component directory groups 108 examples under 48 entries. Start with the value or action a component owns. Add a prop for another presentation or optional behavior. Give a component its own entry when its value or keyboard contract changes. Input and Data remain collections inside Components. The original v0.1 demo stays standalone.

## Morphic Data

**Fluid interaction for structured data.** Movement preserves both scanning density and a keyboard path to each action. The table, chart and timeline are implemented. Grid, tree and kanban remain proposals.

| Component | Relationship to explore | Acceptance check |
| --- | --- | --- |
| Morphic Table | Selection, grouping, editing and actions in a semantic table | Keep IDs stable through filtering, reordering and pagination. Retain rejected drafts. |
| Morphic Data Grid | A moving active cell and an adjacent range | Preserve the active coordinate through virtualization and support keyboard ranges and paste. |
| Morphic Tree | A child branch grows from its parent | Preserve indentation and parent focus when a branch collapses. |
| Morphic Kanban | A card joins a target lane | Keep a placeholder while dragging, offer keyboard moves and restore the card on rejection. |
| Morphic Chart | Inspect or select points and intervals on one shared scale | Retain accessible values and units, represent missing observations and supply a table alternative. |
| Morphic Timeline | Events retain their identity and expand in place | Keep timestamps aligned and retain the focused event after an update. |

## Candidates

| Area | A useful next milestone | Evidence before release |
| --- | --- | --- |
| Accessibility | Test touch and assistive technologies on real devices | Document iOS VoiceOver and Android TalkBack flows for drag, selection and overlays |
| Layout | Explore scrolling and nested scaled containers | Verify that a fast interruption preserves the same visual origin across coordinate changes |
| Components | Evaluate a reorderable list and keyboard grouping across rows | Give keyboard and touch users a complete alternative to dragging and test cancellation |
| Performance | Measure many simultaneous springs and filter regions | Record the browser, hardware, input trace and idle behavior with a repeatable fixture |
| Distribution | Evaluate the local registry for public hosting | Confirm a versioned snapshot, clean installs, upgrade behavior and release authorization |

These are candidates for discussion. Feedback about a concrete interaction and a small reproduction is especially useful.
