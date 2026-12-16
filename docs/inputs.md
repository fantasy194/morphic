# Input surfaces

[Open the six examples](https://fantasy194.github.io/morphic/#/components/inputs) · [Project task table](https://fantasy194.github.io/morphic/#/components/data)

**The field can change shape while the text and caret stay sharp.** Start with `Input` for a single editable value. Choose a different control when the value is a list of tags, a bounded number with stepping or a message waiting to be sent.

## Three layers

1. **Content** keeps glyphs, placeholders, icons, selections and the caret legible. The browser paints editable text once. Do not mirror a live value in a filtered SVG.
2. **Interaction** owns focus, form names, pointer targets, validation, keyboard events and composition. Keep the native field mounted during an animation. A clear control is a button with an accessible name and `type="button"`.
3. **Material** paints the background, detached surfaces and tangent connections. The editable viewport can grow without scaling the glyphs inside it. Local joint blur follows `fusionBlur`. Respect the user's reduced-motion setting.

## Start with one field

```tsx
import { Input } from '@fantasy194/morphic';

<Input label="Task name" name="task" />
```

Add `clearable` to the same input. When the value is editable and nonempty, a clear button separates from the right edge. Use `endAction` for a separate operation that can remain available even when the input is empty. Both actions have their own keyboard target and accessible name. Neither submits a surrounding form automatically.

```tsx
<Input
  label="Task name"
  name="task"
  value={task}
  onValueChange={setTask}
  clearable
  clearLabel="Clear name"
  endAction={{
    label: 'Add task',
    icon: '+',
    disabled: !task.trim(),
    onClick: () => addTask(task.trim()),
  }}
/>
```

[Try both switches](https://fantasy194.github.io/morphic/#/components/Input/endAction) with a draft in the field. Each switch adds or removes one capability without replacing the native input. When space runs out the actions move below the editor.

## Which interaction fits?

| Pattern | Relationship | Behavior |
| --- | --- | --- |
| `Input clearable` | Emergence | Request an empty string and return focus to the editor. |
| `Input filters={{ content, title, label }}` | Derivation | Anchor the filter panel to its button. Escape returns focus to the button. |
| [LiquidTokens](https://fantasy194.github.io/morphic/docs/components/LiquidTokens.md) | Aggregation | Enter or an option adds a tag. Neighbors briefly join on the same line. Removing a tag retires its hit target before the material finishes shrinking. |
| [MagneticStepper](https://fantasy194.github.io/morphic/docs/components/MagneticStepper.md) | Attraction | Focus or hover opens space around the number. Use the buttons, arrow keys or a typed draft within `min`, `max` and `step`. |
| `Input status={status}` | Adaptation | Pass `idle`, `validating`, `valid` or `invalid` with `statusLabel` and `message`. Match asynchronous results to the value that was checked. |
| `Composer suggestions={prompts}` | Absorption | Move the suggestion to the editor and insert its text at the current selection. The host decides what happens on send. |

## Editing focus

Click into an empty field, then type. The editing surface takes on a light tint, including the joins between shapes. The label and caret follow the focus color. When a clear or send button separates, the tint follows the editable body as lines wrap. Keyboard focus on an action changes that action’s own material. In high contrast mode the focus contour follows the outer shape and skips internal seams.

Tags draw their capsule and connecting bridge with the same mix of accent and panel. In `Composer` the moving suggestion picks up the live field color on contact. Only the outer edge remains visible as the cap sinks into the surface.

The [focus tokens](https://fantasy194.github.io/morphic/docs/motion.md) control color, size, tint and timing. They also work on form inputs, token editors, steppers and inline table edits. Selected text uses the accent and its contrasting ink. The browser keeps control of the selection range and uses system colors in high contrast mode.

## Growing with the draft

Try the [Composer](https://fantasy194.github.io/morphic/#/components/Composer). Press the plus button until a line wraps, use Shift+Enter for a deliberate break and remove a line before the field settles. The height changes from the current position in both directions. The text keeps its native font size, line height and selection. Only the visible space changes.

`Composer` measures actual line breaks after edits and width changes. The default editable area grows from 44px (72px with suggestions) up to 132px. Longer drafts scroll inside the field. `LiquidTokens` measures its wrapped rows separately so the frame can catch up without moving the tags to a different line. The first measurement and reduced motion use the final size immediately.

## Controlled values and interruption

Use `value` with `onValueChange` to manage the string in the parent, or `defaultValue` for local editing. Native `onChange`, `name`, `form` and a ref to the input remain available. `hideLabel` keeps a visual label available to assistive technology. A read-only or disabled field has no active clear button.

`LiquidTokens` uses a string array. With `name` set, committed tags become repeated form entries. An unfinished draft is excluded. Use `options` and `allowCustom={false}` to restrict a selection. Numeric values in `MagneticStepper` are numbers. Intermediate text can remain a draft while a person types a decimal.

For a search box, use `type="search"`. Passing `filters` makes search the default type. The caller owns query and filter logic. Put `open` and `onOpenChange` inside `filters` for externally controlled visibility. For validation, use `error` for an ordinary error message or `status` for a separate feedback surface. The example checks email syntax locally.

Pass `suggestions` to `Composer` to enable prompt insertion. Give each suggestion a stable `id`, a short `label` and the full `text`. The default inserts that text verbatim. The demo sets `appendSeparator={'\n'}` to put each new prompt on a fresh line at the end of the draft. The separator counts toward `maxLength` and is skipped at an existing line break, inside the draft or when replacing a selection. An accepted append brings the caret into view.

Input, a changed selection, a reset or a competing suggestion can interrupt travel. Only consume `onSuggestionInsert` after acceptance. Under reduced motion the insertion can happen immediately. The example stores no prompt history and makes no external request.

## Interaction feedback

Use the [feedback tokens](https://fantasy194.github.io/morphic/docs/motion.md) to adjust the pressure of the surrounding material. Setting `--mp-feedback: 0` leaves the actual value, focus, validation and state transitions intact. Do not scale a textarea or its ancestor to simulate a press.

Before shipping, try a long value, a selection in the middle, paste, an input method editor, keyboard-only use, rapid changes, disabled controls and a refused update. Confirm that focus, the submitted value and the visible value agree.

## Existing applications

`LiquidInput`, `FluidSearch` and `AdaptiveValidation` call the same field implementation. Existing `ChatComposer` and `AIComposer` imports use the same message editor. New examples use the base names and show which props enable each behavior.
