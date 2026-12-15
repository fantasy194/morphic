# Input surfaces

[Open the six examples](https://fantasy194.github.io/morphic/#/components/inputs) · [Project task table](https://fantasy194.github.io/morphic/#/components/data)

**The background can change shape. The text being edited must stay still.** Use `Input` for a regular text field and choose a specialized pattern when the relationship between controls helps someone finish a task.

## Three layers

1. **Content** keeps glyphs, placeholders, icons, selections and the caret legible. The browser paints editable text once. Do not mirror a live value in a filtered SVG.
2. **Interaction** owns focus, form names, pointer targets, validation, keyboard events and composition. Keep the native field mounted during an animation. A clear control is a button with an accessible name and `type="button"`.
3. **Material** paints the background, detached surfaces and tangent connections. The editable viewport can grow without scaling the glyphs inside it. Local joint blur follows `fusionBlur`. Respect the user's reduced-motion setting.

## Which input fits?

| Pattern | Relationship | Behavior |
| --- | --- | --- |
| [LiquidInput](https://fantasy194.github.io/morphic/docs/components/LiquidInput.md) | Emergence | A nonempty editable value reveals a clear button. Clearing requests an empty string and returns focus to the field. |
| [FluidSearch](https://fantasy194.github.io/morphic/docs/components/FluidSearch.md) | Derivation | The filter button anchors a connected popover. Provide the controls through `filters`. Escape returns focus to the button. |
| [LiquidTokens](https://fantasy194.github.io/morphic/docs/components/LiquidTokens.md) | Aggregation | Enter or an option adds a tag. Neighbors briefly join on the same line. Removing a tag retires its hit target before the material finishes shrinking. |
| [MagneticStepper](https://fantasy194.github.io/morphic/docs/components/MagneticStepper.md) | Attraction | Focus or hover opens space around the number. Use the buttons, arrow keys or a typed draft within `min`, `max` and `step`. |
| [AdaptiveValidation](https://fantasy194.github.io/morphic/docs/components/AdaptiveValidation.md) | Adaptation | Pass `idle`, `validating`, `valid` or `invalid` plus a meaningful message. Keep asynchronous responses tied to the value that was checked. |
| [AIComposer](https://fantasy194.github.io/morphic/docs/components/AIComposer.md) | Absorption | A suggestion approaches the textarea and inserts its text at the current selection. The host decides what happens when the user sends. |

## Editing focus

Click into an empty field, then type. The editing surface takes on a light tint, including the joins between shapes. The label and caret follow the focus color. When a clear or send button separates, the tint follows the editable body as lines wrap. Keyboard focus on an action changes that action’s own material. In high contrast mode the focus contour follows the outer shape and skips internal seams.

Tags draw their capsule and connecting bridge with the same mix of accent and panel. In AI Composer the moving suggestion picks up the live field color on contact. Only the outer edge remains visible as the cap sinks into the surface.

The [focus tokens](https://fantasy194.github.io/morphic/docs/motion.md) control color, size, tint and timing. They also work on form inputs, token editors, steppers and inline table edits. Selected text uses the accent and its contrasting ink. The browser keeps control of the selection range and uses system colors in high contrast mode.

## Growing with the draft

Try the [Chat Composer](https://fantasy194.github.io/morphic/#/components/ChatComposer). Press the plus button until a line wraps, use Shift+Enter for a deliberate break and remove a line before the field settles. The height changes from the current position in both directions. The text keeps its native font size, line height and selection. Only the visible space changes.

`ChatComposer` and `AIComposer` measure actual line breaks after edits and width changes. The default editable area grows from 44px (72px for the prompt composer) up to 132px. Longer drafts scroll inside the field. `LiquidTokens` measures its wrapped rows separately so the frame can catch up without moving the tags to a different line. The first measurement and reduced motion use the final size immediately.

## Controlled values and interruption

Use `value` with `onValueChange` when the owner holds the value. Use `defaultValue` for local editing. Preserve labels even in compact layouts. A visible label is the default. `hideLabel` on the three single-line field surfaces keeps the accessible name.

`LiquidTokens` uses a string array. With `name` set, committed tags become repeated form entries. An unfinished draft is excluded. Use `options` and `allowCustom={false}` to restrict a selection. Numeric values in `MagneticStepper` are numbers. Intermediate text can remain a draft while a person types a decimal.

`FluidSearch` delegates all query and filter logic to its owner. Pass `open` and `onOpenChange` to control the popover. `AdaptiveValidation` displays the result you provide. The example checks email syntax locally. It cannot establish whether a mailbox exists.

`AIComposer` extends `ChatComposer`. Give each suggestion a stable `id`, a short `label` and the full `text`. The default inserts that text verbatim. The demo sets `appendSeparator={'\n'}` to put each new prompt on a fresh line at the end of the draft. The separator counts toward `maxLength` and is skipped at an existing line break, inside the draft or when replacing a selection. An accepted append brings the caret into view.

Input, a changed selection, a reset or a competing suggestion can interrupt travel. Only consume `onSuggestionInsert` after acceptance. Under reduced motion the insertion can happen immediately. The example stores no prompt history and makes no external request.

## Interaction feedback

Use the [feedback tokens](https://fantasy194.github.io/morphic/docs/motion.md) to adjust the pressure of the surrounding material. Setting `--mp-feedback: 0` leaves the actual value, focus, validation and state transitions intact. Do not scale a textarea or its ancestor to simulate a press.

Before shipping, try a long value, a selection in the middle, paste, an input method editor, keyboard-only use, rapid changes, disabled controls and a refused update. Confirm that focus, the submitted value and the visible value agree.
