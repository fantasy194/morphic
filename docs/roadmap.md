# Roadmap

## Current

v0.7.2 makes the first Shift+F10 and right-click available as soon as a contextual menu's target appears.

v0.7.1 adds a [browser example](cdn.html) using the modules and stylesheet from a GitHub tag. Menus, dialogs and suggestions use a dedicated floating color. Connected panels preserve their source color and share elevation settings.

Single-value editing, messaging, commands and selection use shared state and configurable material. A change in button content can resize the surface smoothly. The playground, component directory and project task table use these public options.

The component directory groups 46 examples under 32 entries. Start with the value or action a component owns. Add a prop for another presentation or optional behavior. Give a component its own entry when its value or keyboard contract changes. Input and Data remain collections inside Components. The original v0.1 demo stays standalone.

## Morphic Data

**Fluid interaction for structured data.** The common requirement is that movement preserves both scanning density and a keyboard path to each action. Only Morphic Table ships in this family today. The following directions describe separate future components.

| Component | Relationship to explore | Acceptance check |
| --- | --- | --- |
| Morphic Table | Selection, grouping, editing and actions in a semantic table | Keep IDs stable through filtering, reordering and pagination. Retain rejected drafts. |
| Morphic Data Grid | A moving active cell and an adjacent range | Preserve the active coordinate through virtualization and support keyboard ranges and paste. |
| Morphic Tree | A child branch grows from its parent | Preserve indentation and parent focus when a branch collapses. |
| Morphic Kanban | A card joins a target lane | Keep a placeholder while dragging, offer keyboard moves and restore the card on rejection. |
| Morphic Chart | A shared mark follows a data point across views | Retain accessible values and units and supply a table alternative. |
| Morphic Timeline | Events share a time scale and expand in place | Keep timestamps aligned and retain the focused event after an update. |

## Candidates

| Area | A useful next milestone | Evidence before release |
| --- | --- | --- |
| Accessibility | Test touch and assistive technologies on real devices | Document iOS VoiceOver and Android TalkBack flows for drag, selection and overlays |
| Layout | Explore scrolling and nested scaled containers | Verify that a fast interruption preserves the same visual origin across coordinate changes |
| Components | Evaluate a reorderable list and keyboard grouping across rows | Give keyboard and touch users a complete alternative to dragging and test cancellation |
| Performance | Measure many simultaneous springs and filter regions | Record the browser, hardware, input trace and idle behavior with a repeatable fixture |
| Distribution | Decide whether to add a registry release | Verify name ownership, package contents, release authorization and a clean install |

These are candidates for discussion. Feedback about a concrete interaction and a small reproduction is especially useful.
