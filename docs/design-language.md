# Morphic design language

Morphic is a flat, fluid interface library. A control can change its shape and position while someone still recognizes it. Liquid Motion System is the layer that makes these changes continuous.

**Motion serves meaning.** When motion is disabled, the same accessible name, state, action and outcome must remain.

## Why this library

When a field opens a sheet or a row becomes an editor, it is easy to lose track of the original object. Morphic lets a person follow it through that change. A shared contour connects the field to its sheet. The row keeps its place while its content becomes editable. On dismissal, the person can resume work at the source.

We use the same test for a new component, an example assembled from existing components and the tools on this site. What would a person lose track of here? What can stay still to help them keep their place?

| Task | Visible relationship | What stays reliable |
| --- | --- | --- |
| Search with a filter | The filter panel grows from the field. A prefixed icon and the submit action belong to the same editor. | The native input, selection and composition survive a change of density. Escape returns to the filter button. |
| Scroll a list | Only an edge with hidden content softens. The cue disappears at the end. | The title, total, scrollbar and focus target remain sharp and usable. |
| Review two tasks | The divider follows input. Each draft belongs to the task selected in the other pane. | Closing details preserves the split and the notes. Cancelling a resize restores the accepted ratio. |
| Add a note | The new row appears under its own heading. Only changed digits roll in the count. | The count comes from the actual list. Existing rows keep their keys. Clearing drafts is quiet and reversible. |
| Try a different theme | The local palette and curvature follow the field into its popup. | The draft and selection stay put. A shared preview link contains presentation settings only. |

Base UI handles interaction semantics, Tailwind supplies layout utilities and the shadcn registry distributes editable code. These choices let the same behavior travel with the component. A static label, an accessible group or a simple surface can be the best way to preserve context. Demonstrate these pieces where they help someone complete a task.

## Six principles

1. **Give related controls a common material.** Set damping, stiffness, proximity and curvature once. Change them locally when the interaction needs it.
2. **Make proximity meaningful.** A slider can join its maximum stop. An unrelated nearby action should remain unaffected.
3. **Preserve identity.** Move an existing highlight or cover between locations. Hold the actual focus target still.
4. **Follow the input.** Direct manipulation tracks the pointer. A release can settle on a valid destination. Cancellation restores the previous choice.
5. **Keep state honest.** Let a parent refuse a change. A finished animation cannot confirm a save, upload or purchase.
6. **Show the relationship with the least motion that works.** A stagger can suggest reading order. A rolling place value can explain a change in magnitude. Routine and destructive actions benefit from stable boundaries.

## Five relationships

Before joining two surfaces, name the relationship the user should see. Keep that information available without motion.

| Relationship | What changes | When the state changes |
| --- | --- | --- |
| Attraction | A slider or draggable stretches toward a valid destination. | A release or an explicit keyboard action confirms it. Cancellation restores the prior value. |
| Fusion | Adjacent selected filters share an edge. Loading particles gather while work continues. | Each filter stays independently pressed. A cycle of the loader never implies completion. |
| Separation | A menu releases actions from one origin. Typing separates the send button from its field. | Only a chosen action or an accepted submission changes the application. |
| Derivation | A list grows from the arrow on a field. A notification extends from its bell. | The list highlights possibilities. A notification reports an event supplied by the host. |
| State transfer | One surface expands, moves and settles at the new position. | The application accepts the next value. A spring can reverse before settling. |

## Organic motion

An event briefly changes the shape of the material that receives it. Each part reacts at a slightly different time. The response ends when the material settles. Reserve continuous motion for an ongoing process such as loading.

In the [notification example](https://fantasy194.github.io/morphic/#/components/SourceToast/single), press Add reminder twice. The first message unfolds from its bell. The next message sends a small crest from the source through the open capsule. Nearby dots draw in and release. The label and close button stay still, even when several arrivals overlap. For independent messages, [stack reminders](https://fantasy194.github.io/morphic/#/components/SourceToast) so each keeps its own undo and dismiss actions. A drop target gives a smaller version of that response when it accepts an item. A canceled drag produces no confirmation pulse.

The same timing can serve different tasks. A selection expands before it moves so you can track its identity. A slider contracts after its disks become one so you can see that it reached its limit. The stronger the evidence for an arrival, the more the receiving surface can respond.

## Pressure and release

Hover suggests what can be touched. A press compresses the surface under the pointer or keyboard focus. Release lets the material recover. The control still occupies the same space. A check mark, selected value or progress update follows the accepted state.

Use `--mp-feedback` for intensity. The default is `1`. Choose `0.5` for a quieter workspace or `0` to remove extra deformation. Values are limited to `0–1.5`. Keep the focus signal, hover contrast and checked state readable at zero. Disabled controls stay still. Dangerous actions can change color without bouncing. This feedback is visual. It never vibrates the device.

## Focus belongs to the next action

Three states can coexist. Hover or pressure shows what the hand is doing. Focus shows where the next key will go. Selection shows what the application has accepted. In a manual tab list, arrow keys move a neutral tint while the selected material stays under the active tab until activation. The contact face follows the same curve 2px inside the material.

Use the smallest surface that unambiguously identifies the target. In the lab, the grips fill and reverse their dots. A field takes on a light tint. The label, leading icon and caret follow its focus color. When the send action separates it becomes a distinct target. In a table, the leading rail joins selected rows while keyboard focus appears at the trailing edge. Hovering an editable title highlights its pencil and leaves the text on the row. High contrast mode uses system colors and a contour where a tint would be lost.

## Palette and mode

Set the palette independently of light and dark mode. Each changes paper, controls, ink and liquid bodies together. A tag and its connecting material share one fill with enough contrast against the focused field. Keep success and error cues stable across palettes. In the playground, a deliberate theme change spreads from the control that changed it. Page content stays at its original size and position. Reduced motion applies the new colors immediately.

## Outlines show overlap

Keep persistent controls and reading surfaces flat. When a menu covers selected rows, give it a distinct fill. The row button, curved join and menu share that fill. An input or select already has a visible surface, so its panel keeps that color.

Where a panel crosses a matching background, trace its outside edge with a solid, one-pixel line. Mix a little accent into the floating fill to define that line. A connected button, neck and panel read as one shape. A detached panel has its own complete outline. Keep icon, text and focus layers independent of that paint.

The shared `--mp-stroke-width` defaults to `1px`. Scope it to a region to change the contour of fields, buttons, filter chips, framed containers and their popups. Dividers use the same width. Icons, chart marks and selection indicators have their own weights. An SVG stroke hidden on one side needs twice that width before clipping. Check the visible edge after clearing the field, wrapping tokens and opening the menu at fractional display scales. Keep the focus ring independently visible via `--mp-focus-width`.

Keep a column’s text start fixed while a value becomes editable. Preserve the inset inside the editor by sharing the available space with the table cell. When content scrolls out of sight, soften only the disappearing edge and blend it into the surrounding surface. The amount already hidden limits the cue. The keyboard ring, pinned labels and native scrollbar stay clear.

## Content, interaction and material

An editor has three jobs. The **content layer** keeps text, the caret, the placeholder and icons sharp. The **interaction layer** keeps the native field, keyboard behavior, focus and validation intact. The **material layer** changes shape around them. Keep every liquid filter on paint alone. Follow the same rule when a table cell becomes an input.

In [Morphic Input](https://fantasy194.github.io/morphic/#/components/inputs), a clear button emerges, search grows a filter panel, adjacent tokens aggregate, a stepper attracts its controls, feedback adapts to validation and a composer absorbs a suggestion. Each action changes the relationship between a field and something nearby.

When a line wraps, change the height of its viewport. Keep the type size, line spacing and insertion point under the browser's control. Deleting a line reverses the same movement without replaying an entrance. Long drafts scroll within a bounded field.

In [Morphic Data](https://fantasy194.github.io/morphic/#/components/data), keep the reading grid stable. Connect adjacent selections and separate them at an expanded detail or a group boundary. Move the column preview before the drop and the actual column after acceptance. Use a rolling count where the quantity changes and an explicit label where the status changes.

Draw a table divider only between unselected rows. Where a selection begins or ends, clear the divider without changing row height. Adjoining selected rows share one continuous surface with a leading rail. An editor, caption or action never stretches along with the rail.

## Composition and density

A feature belongs to the control that owns its meaning. Clearing, filtering and a moving pending contour can all decorate one editable value. Surround it with InputGroup slots only when the caller needs custom, independently focusable content. Keep the editor mounted through appearance, loading and density changes.

Use the shared text, color and control roles in the Tailwind theme. Ordinary actions have a 44px minimum height, compact actions use 36px, and fields use 48px or 32px. A small switch can retain a larger hit area. Keep root-relative type for scalable control text and fixed-size caption roles for dense metadata. Use a component override for an exception and a provider for a whole region. Preserve the numerical geometry of the hit targets when styling the paint.

Use a documented slot for styling, a prop for a semantic choice and a token for a value shared across controls. Host styles must leave keyboard focus, forced colors, reduced motion and the two rendering methods intact.

## Component boundaries

Start with the state someone changes and the operation that commits it. A presentation belongs on that control when the accepted value, keyboard behavior and form contract stay the same. A different value, commit rule or focus model deserves its own control. Reuse the motion and geometry wherever the relationship is the same.

| Starting point | Add a capability | Keep separate |
| --- | --- | --- |
| `Input` edits one native value | `clearable`, `endAction`, `status`, `filters` and `density="compact"` can share one field | `LiquidTokens` edits a list. `MagneticStepper` has numeric bounds and a draft. |
| `Composer` sends a multiline draft | `suggestions`, `onAttach` and `onVoice` leave the textarea mounted | Sending can be rejected, so preserve the draft until acceptance. |
| `Button` fires an action | `magnetic` moves paint and label together. `iconLabel` names an icon. Intrinsic bounds respond to content. | `CopyButton` owns a clipboard request. `Link` follows an address. |
| `Checkbox` toggles an independent choice | `size="compact"`, `hideLabel` and `checked="mixed"` support dense rows and partial selection | `Switch` represents a binary setting. It has no partial state. |
| `RadioGroup` accepts one choice | `segmented` puts the choices on a track; `size="compact"` works in either presentation | `Select` opens a list. `GooeyTabs` switches panels. `SharedElement` moves a visual between layouts. |
| `Slider` chooses a range value | `magneticStop` adds a second target at the last reachable step | `MorphicProgress` reports completed work. |
| `FilterChips` selects conditions | `variant="applied"` displays conditions that can be removed | A tag editor can also create values. |
| `Menu` offers commands | `contextual` anchors a command list to the relevant item | `MorphingPopover` can contain a form. `Dialog` takes modal focus. |
| `FusionPair` paints two bodies | The interactive `FusionField` example controls their distance | Pointer capture and keyboard changes belong to the field. Pure rendering takes no focus. |
| `Calendar` chooses dates or wall-clock times | `mode` describes the value. `presentation` describes its location. `quickSelect` proposes a value. | A highlighted day under the pointer never submits a form. The application resolves time zones and schedules. |
| `Select` chooses options | `searchable` filters candidates. `multiple` and `selectionMode="apply"` stage a set. | Use `LiquidTokens` to parse new values from typed or pasted text. |
| `MorphicChart` shows observations | A pointer or arrow key inspects a sample. Activation selects it. | A connected `MorphicTimeline` describes the accepted event set. Keep both views usable without the other. |
| `RefreshControl` requests new data | Optional countdown and activity signals pause background updates. | The owner confirms completion, decides when to retry and supplies the latest successful timestamp. |

The directory groups examples by these decisions. A new visual preset should start as a small example using existing props. Introduce a new public name when a caller must manage a distinct task.

Compact controls keep the same value and keyboard contract. Allow room for wrapped input actions and for the larger touch target of a compact `Switch`.

## Selection through time

The date pill unfolds into a month. Turning the month into a year moves each day toward its corresponding dot. A range joins only adjacent cells on the same week row. Leave space between unrelated dates and keep the two endpoints recognizable. A preview can move as a pointer or keyboard focus changes. In a staged field only **Apply** replaces the accepted value. **Cancel** discards the draft, including a pending clear.

The same distinction applies to data views. A refresh can leave readable rows in place. A transient error belongs to the affected region. A retained hidden panel can keep its draft while its background work is paused. Under reduced motion each view reaches its destination directly, with the same keyboard actions and final state.

## Patterns

| Intent | Motion | Use |
| --- | --- | --- |
| Select a value | One highlight grows and travels to the checked option | `RadioGroup segmented` |
| Switch content | A shared highlight travels to the tab for the active panel | `GooeyTabs` |
| Move between views | A visual keeps its bounds and velocity across layouts | `SharedLayout` with `SharedElement` |
| Change a binary setting | The thumb swells on its way to the new end | `Switch` |
| Choose independent or exclusive items | A local mark shows the accepted choice | `Checkbox`, `RadioGroup` |
| Take an action | A press compresses the surface. A primary action may respond to proximity | `Button`, `Button magnetic` |
| Edit a value | Keep labels, focus and validation messages stable | `Input` |
| Inspect a section or complete a task | Expand content or move focus into the dialog without a confirmation pulse | `Accordion`, `Dialog` |
| Read a collection | The first visible item leads the rest | `Stagger` |
| Compare quantities | Moving reels soften briefly. Separators stay sharp | `RollingNumber` |
| Change a short status | The incoming label rolls into focus as its container resizes | `TextTransition` |
| Join two disks | Only the band between tangent points softens | `FusionPair` |
| Move between pages | The active mark travels to the new link | `Navigation`, `Link` |
| Inspect material | Drag two disks or tune a value on a native range | `FusionField`, `Slider` |
| Reuse an example | The copy action reports the clipboard result | `CodeBlock`, `CopyButton` |
| Approach a stop | A concave arc grows between two disks | `Slider magneticStop`, `GooeyDraggable` |
| Branch from a source | Actions unfold from the trigger | `Menu`, `MorphingPopover` |
| Choose from a list | A sheet grows from the field and returns on dismissal | `Select` |
| Compose a message | The send action separates when a draft appears | `Composer` |
| Combine conditions | Only same-row neighbors share an edge | `FilterChips` |
| Announce an event | The first message extends from its source. Updates ripple through it. Independent messages form a stack | `SourceToast` |
| Indicate ongoing work | Several shapes converge inside one mask | `MetaballLoader` |
| Show confirmed progress | A marker travels between named steps | `LiquidTransition` |

In the playlist example, the cover answers “which playlist?”, the digits answer “how many plays?” and the track entrance sets the new reading order. All three use the same selected playlist. A second selection can interrupt the first transition.

## Typography and icons

Keep English words, dates and numbers in Manrope. In Chinese copy, Noto Sans SC supplies the Han characters alongside the same Latin face. Use the document language for pronunciation and local punctuation. Mark a component name as English in Chinese navigation.

| Role | CSS variable | Examples |
| --- | --- | --- |
| Body | `--mp-font` | Descriptions, labels and feedback |
| Heading | `--mp-heading-font` | Page, section and dialog titles |
| Control | `--mp-control-font` | Buttons, form fields, date selectors and chips |
| Numeric | `--mp-number-font` | Tabular dates, times, measurements and counts |
| Code | `--mp-code-font` | Snippets and identifiers in code blocks |

Heading, control and numeric roles inherit the local text face unless the host overrides them. Use tabular figures for changing values. Code uses a system monospace face and local CJK fallbacks. The playground loads its own fonts. Importing the component stylesheet makes no font requests.

Use `Icon` for controls and state symbols. A check in a circle means a confirmed result, an alert in a circle marks an item awaiting review, and a refresh arrow requests new data. Decorative icons inherit the text color and stay out of the accessible name. Give the button its own name with `iconLabel`, or give a meaningful standalone image a `label`. An icon library covers symbols. Preserve paths that encode data, geometry, brand identity or motion.

## Shape and legibility

Two unequal disks use a circular fillet tangent to both disks. Its neck closes at the geometric threshold. Multi-shape effects can use a bounded SVG filter. Keep text, focus marks, icons and interactive targets outside that filter.

Soften the connecting arc across its full length, as in Filter Chips. The circular shoulders remain solid. A thinning bridge gains a little softness before separation. Use `fusionBlur` on `MotionProvider` for the whole composition, or on `FusionPair` for one pair of disks. Keep the convex shoulders clear. A rolling digit or a changing short label may soften briefly on its own layer. Keep stationary text, editable content and the caret sharp. Expose the accepted value immediately, with outgoing layers hidden from assistive technology.

The mark uses a fourth-order superellipse. Only the neck between the disks is softened. Components use flat surfaces, clear text, one accent and visible focus. Keep previews distinguishable from committed values in both themes.

For a moving selection, pair the outer track and inner highlight. The global `superellipse` exponent controls the turn, from round (2) to more rectangular (5), with 3 as the default. Apply the same exponent to the free corners of fields, buttons, sheets and the composer. Keep the circular contact points that define a fillet. Keep a consistent gap through the corners when the selection rests on the first or last item. This applies to the compact renderer control, view settings and panel tabs. A switch retains its circular thumb and circular track ends.

## Design references

The input loading gesture follows the supplied Glide study in `morphic-flow.html`. The traveling wave indicates pending work. Its shape never signals a successful result.

- [Liquid Glass](https://github.com/bilalgursen/liquid-glass) informed the timing of a surface stretching from an origin and returning to it. Morphic uses solid fills, local softness and independently computed paths.
- [Liquid Glass Toast](https://liquidglass.onemorethink.dev/docs/toast) inspired a local response around the arriving message. Morphic draws a small field of points and deforms its own capsule. It never captures or distorts the host page.
- [Base UI](https://base-ui.com/react/overview/quick-start) supplies unstyled interaction primitives for the React layer.
- [Motion layout animations](https://motion.dev/docs/react-layout-animations) illustrate how layout can preserve visual identity.
- [NumberFlow](https://number-flow.barvian.me/) demonstrates the readability of digit-level transitions.

Morphic implements its own spring loop, layout handoff, SVG geometry and number reels. The model is tuned for interface feedback and makes no claim of fluid simulation.
