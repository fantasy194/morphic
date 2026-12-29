# Input surfaces

[Open the six examples](https://fantasy194.github.io/morphic/#/components/inputs) · [Project task table](https://fantasy194.github.io/morphic/#/components/data)

**The field can change shape while the text and caret stay sharp.** Start with `Input` for a single editable value. Choose a different control when the value is a list of tags, a bounded number with stepping or a message waiting to be sent.

## Three layers

1. **Content** keeps glyphs, placeholders, icons, selections and the caret legible. The browser paints editable text once. Do not mirror a live value in a filtered SVG.
2. **Interaction** owns focus, form names, pointer targets, validation, keyboard events and composition. Keep the native field mounted during an animation. A clear control is a button with an accessible name and `type="button"`.
3. **Material** paints the background, detached surfaces and tangent connections. The editable viewport can grow without scaling the glyphs inside it. Local joint blur follows `fusionBlur`. Respect the user's reduced-motion setting.

## Start with one field

```tsx
import { Icon, Input } from '@fantasy194/morphic';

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
    icon: <Icon name="plus" size={16} />,
    disabled: !task.trim(),
    onClick: () => addTask(task.trim()),
  }}
/>
```

[Try both switches](https://fantasy194.github.io/morphic/#/components/Input/endAction) with a draft in the field. Each switch adds or removes one capability without replacing the native input. When space runs out the actions move below the editor.

For a 32px field, use [`density="compact"`](https://fantasy194.github.io/morphic/#/components/Input/compact). Omit it or use `density="default"` for the 48px field. Native `size` remains a numeric width in characters, so `<Input label="Find tasks" density="compact" size={18} />` keeps both meanings. The field CSS sets its width to 100%; `size` does not limit the entered length. Allow extra height when actions wrap.

## Loading while editing

[Try the traveling wave](https://fantasy194.github.io/morphic/#/components/Input/loading). Set `loading={pending}` to join the action and field into a single moving shape. The value, selection, caret and buttons stay in their original positions. The host starts, finishes and cancels the request.

```tsx
<Input
  label="Find tasks"
  hideLabel
  name="query"
  value={query}
  onValueChange={setQuery}
  loading={pending && { period: 1.28, dots: true, paused }}
  endAction={
    pending
      ? { label: 'Stop search', icon: <Icon name="x" />, onClick: cancel }
      : { label: 'Search', icon: <Icon name="arrow-up" />, onClick: search }
  }
/>
```

The period defaults to 1.28 seconds at normal speed and accepts 0.65–12 seconds. The wave follows the shared motion speed. Set `dots: false` to hide the trail. A visible label or hint reserves its side of the field. For dense forms, disable the dots or leave about 52px of space on the exposed sides.

The input reports `aria-busy="true"` while loading and stays editable. Pausing the wave leaves the busy state intact. Use a status message to explain work to screen readers. Keep validation separate through `status` and `message`. The example stops on edit or Escape and starts again on Enter. Those choices belong to the host.

Reduced motion holds the shape still. In forced colors, the native text and focus outline remain visible. A filter panel keeps its attachment while open. A narrow field with wrapped actions retains its fill and skips the wave.

## Which interaction fits?

| Pattern | Relationship | Behavior |
| --- | --- | --- |
| `Input clearable` | Emergence | Request an empty string and return focus to the editor. |
| `Input filters={{ content, title, label }}` | Derivation | Anchor the filter panel to its button. Escape returns focus to the button. |
| [LiquidTokens](https://fantasy194.github.io/morphic/docs/components/LiquidTokens.md) | Aggregation | Enter or an option adds a tag. Neighbors briefly join on the same line. Removing a tag retires its hit target before the material finishes shrinking. |
| [MagneticStepper](https://fantasy194.github.io/morphic/docs/components/MagneticStepper.md) | Attraction | Focus or hover opens space around the number. Use the buttons, arrow keys or a typed draft within `min`, `max` and `step`. |
| `Input status={status}` | Adaptation | Pass `idle`, `validating`, `valid` or `invalid` with `statusLabel` and `message`. Match asynchronous results to the value that was checked. |
| `Composer suggestions={prompts}` | Absorption | Move the suggestion to the editor and insert its text at the current selection. The host decides what happens on send. |

## Calendar

One `Calendar` owns the accepted value. Its `presentation` changes where the editor lives. The [calendar examples](https://fantasy194.github.io/morphic/#/components/Calendar) share `presentation="expand"`. Date, range, multiple, date-time, time and quick selection unfold from a pill in place. The [activity filter](https://fantasy194.github.io/morphic/#/components/data) uses the default `popover` to keep its toolbar in place. Use `inline` for a calendar that stays visible. The month heading switches to a twelve-month dot view. Selecting a month returns to its day grid.

```tsx
import { Calendar } from '@fantasy194/morphic';

<Calendar label="Due date" presentation="expand" />
<Calendar label="Review days" mode="multiple" maxSelections={5} name="days" />
<Calendar
  label="Activity window"
  mode="range"
  type="datetime"
  name={['from', 'to']}
  quickSelect
  disableFuture
  maxDays={31}
  clearable
/>
```

| Intent | Properties | Value |
| --- | --- | --- |
| One date | Defaults | `'2026-12-28'` or `null` |
| An inclusive interval | `mode="range"` | `{ start, end }` or `null` |
| Independent dates | `mode="multiple"` | A sorted array of unique local dates, empty when cleared |
| One clock time or a same-day interval | `type="time"` with single or range mode | `HH:mm`, or two such values |
| A date with its time, including across midnight | `type="datetime"` with single or range mode | `YYYY-MM-DDTHH:mm`, or two such values |

Use `precision="second"` to include `:ss` in time values. Values represent wall time. The owner supplies any time zone conversion and resolves repeated hours at daylight saving changes. A date-only datetime bound includes the whole boundary day. `maxDays` counts calendar dates including both ends. `isDateDisabled(day)` also checks dates inside an interval. Set `disableFuture` for a local upper limit and provide a stable `now` for deterministic rendering. `weekStartsOn` defaults to Monday. `locale="zh-CN"` enables Chinese controls.

The first range click creates a draft. Hover or move with the arrow keys to inspect a valid interval. Choose the second day in either order. A time interval on the same date must end at or after its start. Multiple dates and manual time edits use **Apply** by default. Set `confirm` for a staged date or range. Escape, Cancel and outside dismissal abandon the draft. A clear action in a staged editor also awaits confirmation.

In multiple mode the count and selected dates share one row. Only this row scrolls as dates accumulate. This keeps the next day under the pointer, even if the popup opens above the field. Tab through the selected dates and press Enter to remove one. Focus moves to another date in the list or back to the grid when the list is empty.

Paste a complete clock value in a time segment, for example `09:45` or `0945` at minute precision. An invalid clock leaves every segment unchanged. Arrow keys adjust values and move between segments. Enter in a segment focuses **Apply** when the draft is valid. A required date set must contain at least one day, including when selected by shortcut.

`quickSelect` enables localized shortcuts. For datetime ranges, rolling windows include `endIsNow: true` with the sampled endpoint. Editing the clocks or choosing dates manually creates a fixed interval. `quickSelectLayout="menu"` opens directly to presets. A menu shortcut applies in one step unless `confirm` is set. **Custom range** opens the editor. An array of `{ label, value }` supplies application-specific choices. A value can be a pure function of the local clock. All shortcuts pass the same bounds, count and disabled-day checks as manual input.

```tsx
<Calendar
  label="Review window"
  type="time"
  mode="range"
  min="08:00"
  max="18:00"
  quickSelect={[{ label: 'Morning', value: { start: '09:00', end: '11:30' } }]}
/>
```

Use `value` with `onValueChange` for controlled acceptance, or `defaultValue` for an initial value. The value on the trigger and in form data stays with the owner on rejection. A single `name` yields repeated entries for sets and ranges. A range can take two field names. Empty and disabled controls submit no values. `required` participates in native form validation. Use `form` to associate a field with a separate form.

Arrow keys move by day or week. Home and End use the configured week boundary. Page Up and Page Down change month, with Shift for a year. Enter and Space choose the focused day. In the time editor, type digits, paste a complete time or use Up and Down on a segment. Press Escape to exit without applying.

## Searchable choices and batches

Use `Select searchable` to filter a known list. `allowCustomValue` permits creation and `clearable` permits clearing. Add `multiple` when the accepted value is a list. `selectionMode="apply"` keeps a private draft until confirmation and `maxValues` caps the selection. Provide `renderOption` or `renderValue` for richer labels. Keep each item's plain label available for search and assistive technology.

`loadOptions({ query, cursor, signal })` returns a promise of `{ items, nextCursor? }`. Its pages supply the visible choices. Static `items` can supply labels for already selected values. Forward the abort signal, return a new cursor for each page, and change `loadKey` if the source or permissions change. The picker discards obsolete results and supports retry. Multiple choices submit repeated entries under one form name. See `#/components/Select/multiple`.

Use `LiquidTokens` for an editable list instead. Configure `separators` and `parseToken` for pasted batches. Invalid or rejected input remains available to correct. `Input` and `LiquidTokens` accept `requiredIndicator` for visible requirement text. Keep the underlying validation rule on the field.

Use `FieldLabel htmlFor="..."` with the `id` of an `Input`. For a group of `Checkbox` controls, give each checkbox its own label and set the group's `aria-labelledby` to the `id` of the shared `FieldLabel`. Set `required` on the input itself to enforce validation. [Try both label patterns](https://fantasy194.github.io/morphic/#/components/FieldLabel).

### Displaying an accepted interval

Use `formatCalendarRange(range, locale)` for a compact `label` and the full `detail`. A saved relative interval uses its recorded end when matching a built-in shortcut. Opening a report later does not change that interval. Use `detail` as an accessible description when only the short label fits. Pass endpoints with the same precision.

`#/components/data` shows a controlled calendar filtering a chart. Its timeline changes only after the new range is applied or a chart point is activated. The recipe groups observations by their calendar-day string.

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
