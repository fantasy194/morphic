# Morphic Data

Fluid interaction for structured data.

[Open project tasks](https://fantasy194.github.io/morphic/#/components/data) · [Table example and TypeScript API](https://fantasy194.github.io/morphic/docs/components/MorphicTable.md)

Morphic Table is the first component of this family. Keep column alignment, text and hit targets stable. Use a continuous rail for a selection, a shared highlight for pagination and a local connection to reveal a valid group target. A row divider is visible between unselected neighbors. At a selection boundary its space stays reserved and the curved edge remains unobstructed. A pointer approaching a target is a preview. Dropping the column requests the change.

## Data contract

Define `MorphicColumn<Row>[]` and supply `rows` and `getRowId`. Each row and column needs a unique, nonempty string ID. Keep IDs stable across edits, filtering, sorting and pagination. Create fresh row objects and arrays when values change. Use `value(row)` for the scalar being sorted, searched, filtered, grouped or edited. Use `render(row)` for a visual cell. `compare(a,b)` overrides the default numeric or locale-aware comparison. `choices` maps stored values to display labels.

The component uses a native `table`, column headers and separate row groups. It paginates supplied records in memory. It has no data fetching, spreadsheet cursor, virtualization or persistence layer. Wrap it in a container with space to shrink. Narrow views scroll horizontally within the table and show the quick filter as a picker.

## Working with a view

- `view` and `onViewChange` form a controlled pair. `defaultView` initializes local state. The view contains `query`, `filters`, `sort`, a one-based `page`, `groupBy` and `columnOrder`. Keep `selectedIds` and `onSelectionChange` separate from the view.
- Search matches every word against the ID, raw values and translated choices. Focus a control in the table and press `/` to search. This shortcut leaves text editing alone. Escape clears the query.
- Filters combine alternatives within a column and require all active columns to match. `quickFilter` names one filterable column for a single-choice shortcut. Its counts include the query and other filters. Each condition in the filter panel produces a removable pill. A view with multiple values in the shortcut column displays a combined selection and one removable pill per value.
- Click a sortable header to cycle through ascending, descending and original order. Search, sort, group and filter changes reset the page. Records are grouped before paging. A group split across pages keeps its total matching count.
- Drag a column grip to move it or drop a groupable column on the grouping strip. Escape or pointer cancellation abandons the preview. Click the grip or open **Reorder columns** for keyboard controls. A **Group by column** picker offers the same grouping without a drag. The keyboard controls expand to their measured height and can reverse mid-motion. Closing the controls restores focus to the trigger.
- Move focus to a row to see its trailing mark. When you scroll sideways, the mark stays at the visible edge of the table. The selection rail stays on the leading edge. Adjacent selected rows share a surface. Dividers stop before its rounded ends. Focusing a checkbox, editor or action gives that control its own feedback. Hover over a task title to highlight the edit pencil. The editor surface appears when editing starts.
- The header checkbox affects visible records on the current page. Hidden or collapsed selections remain selected. The footer counts selected rows outside the current view. Batch actions receive all selected rows still present in `rows`. Use **Clear selection** to release them.
- Double-click an editable value or use its edit button. Enter submits, Escape cancels. `validate` returns an error message for a draft that cannot be submitted. `onCellEdit` receives the row, column ID and string. Parse the string when editing other types. Update the owner's rows on success. Return `false` or reject to keep the draft open. An unsaved edit survives a page change, filter or collapsed group while its row and column remain in the table data. It returns without taking focus. Removing the row or column discards the draft.
- `renderDetails` supplies expanded content. Use `renderGroup` for a custom group label. The `MorphicGroup` descriptor contains the column, raw value, label and count. `MorphicColumn` and `MorphicGroup` are TypeScript types.
- Give actions unique, nonempty IDs. Each ID identifies a single operation. Action `scope` is `row`, `selection` or `both`. An omitted scope enables both. Pass `disabled` for operations that do not apply and `destructive: true` to keep a dangerous action still. Open the menu with a row action button, right-click or Shift+F10 on the row. Business confirmation belongs to the owner.
- Supply `loading`, `error` or `empty` for non-data states. Existing controls keep their position. Error and loading states hide row and batch actions. A filtered empty result offers a way to clear the active constraints.

## Reusable parts

| Export | Purpose |
| --- | --- |
| `MorphicTable` | Composes the data view, grouping, selection, editor and actions. |
| `Input` | Combine `clearable` and `filters` to search and refine the result in one field. |
| `RadioGroup segmented` | Choose one preset view. A compact `Select` presents the same value on narrow screens. |
| `Checkbox size="compact"` | Toggle a condition or row with a label. A page can be partially selected with `checked="mixed"`. |
| `MorphicCell` | Inline text editor with cancellable drafts and asynchronous acceptance. |
| `FilterChips variant="applied"` | Pass the active values and accept removals in `onValueChange`. |
| `MorphicProgress` | Shows an accepted value from 0 to 100. Unavailable values remain indeterminate. |
| `Menu contextual` | Anchor actions to a row. Use `contextTargetRef` to open them from its context menu event. |
| `MorphicPagination` | Controlled one-based page navigation. The highlight follows the accepted page. |

The table keeps a native `MorphicCheckbox` input for selection, sharing the same mark and accepted state as `Checkbox`. This preserves the DOM `indeterminate` property and the native ref. Existing callers of `MorphicFilter` and `MorphicContextMenu` can keep using their original callback contracts.

## Project tasks example

The example uses fictional tasks. Activity, status and edits live in the current example. Reset restores the initial records. The page uses the same public imports as an installed package. The [published guide](https://fantasy194.github.io/morphic/docs/data.md) includes both files.
