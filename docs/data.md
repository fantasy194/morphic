# Morphic Data

Fluid interaction for structured data.

[Open project tasks](https://fantasy194.github.io/morphic/#/components/data) · [Table example and TypeScript API](https://fantasy194.github.io/morphic/docs/components/MorphicTable.md)

Morphic Table is the first component of this family. Keep column alignment, text and hit targets stable. Use a continuous rail for a selection, a shared highlight for pagination and a local connection to reveal a valid group target. A row divider is visible between unselected neighbors. At a selection boundary its space stays reserved and the curved edge remains unobstructed. A pointer approaching a target is a preview. Dropping the column requests the change.

## Data contract

Define `MorphicColumn<Row>[]` and supply `rows` and `getRowId`. Each row and column needs a unique, nonempty string ID. Keep IDs stable across edits, filtering, sorting and pagination. Create fresh row objects and arrays when values change. Use `value(row)` for the scalar being sorted, searched, filtered, grouped or edited. Use `render(row)` for a visual cell. `compare(a,b)` overrides the default numeric or locale-aware comparison. `choices` maps stored values to display labels.

The component uses a native `table`, column headers and separate row groups. By default it paginates supplied records in memory. Fetching, persistence and business permissions belong to the application. Wrap it in a container with space to shrink. Narrow views scroll horizontally within the table and show the quick filter as a picker.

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

## Server-owned pages

Supply `manual={{ total }}` with the rows for one accepted page. The application applies the requested query, filters, sort, grouping and page. Keep the displayed `view` and `rows` synchronized and guard against late responses in the owner. Optional `quickCounts`, `quickTotal` and `groupCounts` carry totals from the server. Without a full group count, `countScope` reports the page scope.

Use `selectedIds` to preserve a selection across pages. Supply `selectedRows` for records outside the visible page when commands need them. A batch command waits until all selected IDs resolve. Retain unsaved edits outside the table if the server removes their rows from the supplied page. `pageSizes` offers a size menu. Pair `pageSize` with `onPageSizeChange` when the owner controls it. Changing page size requests page one.

`density="compact"` reduces row spacing. `onRowActivate` gives a row its own action. Clicks on editors, checkboxes or menus keep their individual meaning. Try the table examples for loading, retry, refreshing existing rows and a custom footer.

For a native table, spread `getRowActivationProps(() => openRecord(row.id))` on each actionable `tr`. Enter and Space activate the focused row. Selecting text, cancelling a pointer gesture or using a nested control leaves the row action alone. The helper keeps the table semantics. Pass a localized `description` or `language: 'zh'` as an option.

## Charts and events

`MorphicChart` draws equally spaced observations in the supplied order. Choose a line, `variant="bar"` or a compact `variant="sparkline"`. `stacked` accumulates positive and negative bar segments separately. Keep missing values distinct from zero. Supply a common unit and a plain label for each series. A table exposes the underlying observations. Group uneven source times into comparable buckets in the application. Ticks share the positions used for the marks and pointer inspection. The axis measures its labels and hides intermediate ticks when space is tight. Every observation remains reachable with the keyboard and in the table. A missing line value leaves a gap.

Inspect a point with the pointer or arrow keys. `onPointSelect(point, index)` requests selection on deliberate activation. `selectedPointId` keeps the accepted point with its owner. `selectableRange` offers separate start and end controls. `dragRange` also enables horizontal selection over the plot and keeps both sliders available for keyboard input. Dragging previews the interval. Releasing the pointer requests a change through `onRangeChange`. Set `range` to the accepted pair of point IDs. Filtering other views is an application decision.

`MorphicTimeline` keeps timestamps aligned and preserves the supplied event order. Each event has a stable ID, time and title. Include `dateTime` for a machine-readable timestamp and `details` for in-place expansion. `expandedIds` can be controlled. Always provide status text when tone conveys meaning. Vertical spacing follows content height. Prepending a new ID unfolds the event upward from the next node. The rail and content move together. Removing it reverses the motion while the existing events keep their open details and focus. Use a bottom-aligned parent to keep the older events visually anchored.

## Reusable parts

| Export | Purpose |
| --- | --- |
| `MorphicTable` | Composes the data view, grouping, selection, editor and actions. |
| `MorphicSortButton` | Request a sort from a custom header. Put `aria-sort` on the sorted `th` so the accepted direction is available to assistive technology. |
| `ErrorState` | Keep a failed region visible through a retry. A resolved retry promise releases the button. The owner decides when to replace the error with content. |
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

The example uses fictional tasks. Activity, status and edits live in the current example. Reset restores the initial records. The page uses the same public imports as an installed package. The generated guide includes the source and styles for both recipes.

## Project activity example

The activity section below the task table is an independent data set. A controlled `Calendar mode="range" confirm` selects from thirty local dates. Each point ID is its calendar date. Only applying a range filters the chart. A selected day inside the new range stays selected. Otherwise the timeline moves to the new end date. Use Home, End or the arrow keys to inspect a point, then Enter or Space to display its events. A zero count produces an empty timeline for that day. The calendar's **Cancel** action leaves the chart and event list intact.
