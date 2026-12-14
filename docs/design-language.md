# Morphic design language

Morphic is a flat, fluid interface library. A control can change its shape and position while someone still recognizes it. Liquid Motion System is the layer that makes these changes continuous.

**Motion serves meaning.** When motion is disabled, the same accessible name, state, action and outcome must remain.

## Six principles

1. **Give related controls a common material.** Set damping, stiffness, proximity and curvature once. Change them locally when the interaction needs it.
2. **Make proximity meaningful.** A slider can join its maximum stop. An unrelated nearby action should remain unaffected.
3. **Preserve identity.** Move an existing highlight or cover between locations. Hold the actual focus target still.
4. **Follow the input.** Direct manipulation tracks the pointer. A release can settle on a valid destination. Cancellation restores the previous choice.
5. **Keep state honest.** Let a parent refuse a change. A finished animation cannot confirm a save, upload or purchase.
6. **Show the relationship with the least motion that works.** A stagger can suggest reading order. A rolling place value can explain a change in magnitude. Routine and destructive actions benefit from stable boundaries.

## Patterns

| Intent | Motion | Use |
| --- | --- | --- |
| Select a value | A surface changes location and width | `SegmentedControl` |
| Switch content | The leading edge moves first and the trailing edge catches up | `GooeyTabs` |
| Move between views | The previous bounds and velocity travel to a new destination | `SharedLayout` with `SharedElement` |
| Read a collection | The first visible item leads the rest | `Stagger` |
| Compare quantities | Place values roll, separators remain readable | `RollingNumber` |
| Approach a stop | A concave arc grows between two disks | `LiquidSlider`, `GooeyDraggable` |
| Branch from a source | Actions unfold from the trigger | `LiquidMenu`, `MorphingPopover` |
| Indicate ongoing work | Several shapes converge inside one mask | `MetaballLoader` |
| Show confirmed progress | A marker travels between named steps | `LiquidTransition` |

In the playlist example, the cover answers “which playlist?”, the digits answer “how many plays?” and the track entrance sets the new reading order. All three use the same selected playlist. A second selection can interrupt the first transition.

## Shape and legibility

Two unequal disks use a circular fillet tangent to both disks. Its neck closes at the geometric threshold. Multi-shape effects can use a bounded SVG filter. Keep text, focus outlines, icons and interactive targets outside that filter.

The mark uses a fourth-order superellipse. Only the neck between the disks is softened. Components use flat surfaces, clear text, one accent and visible focus. Keep previews distinguishable from committed values in both themes.

## Design references

- [Base UI](https://base-ui.com/react/overview/quick-start) supplies unstyled interaction primitives for the React layer.
- [Motion layout animations](https://motion.dev/docs/react-layout-animations) illustrate how layout can preserve visual identity.
- [NumberFlow](https://number-flow.barvian.me/) demonstrates the readability of digit-level transitions.

Morphic implements its own spring loop, layout handoff, SVG geometry and number reels. The model is tuned for interface feedback and makes no claim of fluid simulation.
