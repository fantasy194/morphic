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

In the [notification example](https://fantasy194.github.io/morphic/#/components/SourceToast), press Add reminder twice. The first message unfolds from its bell. The next message sends a small crest from the source through the open capsule. Nearby dots draw in and release. The label and close button stay still, even when several arrivals overlap. A drop target gives a smaller version of that response when it accepts an item. A canceled drag produces no confirmation pulse.

The same timing can serve different tasks. A selection expands before it moves so you can track its identity. A slider contracts after its disks become one so you can see that it reached its limit. The stronger the evidence for an arrival, the more the receiving surface can respond.

## Patterns

| Intent | Motion | Use |
| --- | --- | --- |
| Select a value | One highlight grows and travels to the checked option | `SegmentedControl` |
| Switch content | A shared highlight travels to the tab for the active panel | `GooeyTabs` |
| Move between views | A visual keeps its bounds and velocity across layouts | `SharedLayout` with `SharedElement` |
| Change a binary setting | The thumb swells on its way to the new end | `Switch` |
| Choose independent or exclusive items | A local mark shows the accepted choice | `Checkbox`, `RadioGroup` |
| Take an action | A press compresses the surface. A primary action may respond to proximity | `Button`, `MagneticButton` |
| Edit a value | Keep labels, focus and validation messages stable | `Input` |
| Inspect a section or complete a task | Expand content or move focus into the dialog without a confirmation pulse | `Accordion`, `Dialog` |
| Read a collection | The first visible item leads the rest | `Stagger` |
| Compare quantities | Moving reels soften briefly. Separators stay sharp | `RollingNumber` |
| Join two disks | Only the band between tangent points softens | `FusionPair` |
| Approach a stop | A concave arc grows between two disks | `LiquidSlider`, `GooeyDraggable` |
| Branch from a source | Actions unfold from the trigger | `LiquidMenu`, `MorphingPopover` |
| Choose from a list | A sheet grows from the field and returns on dismissal | `Select` |
| Compose a message | The send action separates when a draft appears | `ChatComposer` |
| Combine conditions | Only same-row neighbors share an edge | `FilterChips` |
| Announce an event | The first message extends from its source. Further arrivals ripple through it | `SourceToast` |
| Indicate ongoing work | Several shapes converge inside one mask | `MetaballLoader` |
| Show confirmed progress | A marker travels between named steps | `LiquidTransition` |

In the playlist example, the cover answers “which playlist?”, the digits answer “how many plays?” and the track entrance sets the new reading order. All three use the same selected playlist. A second selection can interrupt the first transition.

## Shape and legibility

Two unequal disks use a circular fillet tangent to both disks. Its neck closes at the geometric threshold. Multi-shape effects can use a bounded SVG filter. Keep text, focus outlines, icons and interactive targets outside that filter.

Soften the connecting arc across its full length, as in Filter Chips. The circular shoulders remain solid. A thinning bridge gains a little softness before separation. Use `fusionBlur` on `MotionProvider` for the whole composition, or on `FusionPair` for one pair of disks. Keep the convex shoulders clear. The only text that softens is a moving number reel, using its own speed-dependent blur. The accessible value, punctuation and stationary digits remain unaffected.

The mark uses a fourth-order superellipse. Only the neck between the disks is softened. Components use flat surfaces, clear text, one accent and visible focus. Keep previews distinguishable from committed values in both themes.

For a moving selection, pair the outer track and inner highlight. The global `superellipse` exponent controls the turn, from round (2) to more rectangular (5), with 3 as the default. Apply the same exponent to the free corners of fields, buttons, sheets and the composer. Keep the circular contact points that define a fillet. Keep a consistent gap through the corners when the selection rests on the first or last item. This applies to the compact renderer control, view settings and panel tabs. A switch retains its circular thumb and circular track ends.

## Design references

- [Liquid Glass](https://github.com/bilalgursen/liquid-glass) informed the timing of a surface stretching from an origin and returning to it. Morphic uses solid fills, local softness and independently computed paths.
- [Liquid Glass Toast](https://liquidglass.onemorethink.dev/docs/toast) inspired a local response around the arriving message. Morphic draws a small field of points and deforms its own capsule. It never captures or distorts the host page.
- [Base UI](https://base-ui.com/react/overview/quick-start) supplies unstyled interaction primitives for the React layer.
- [Motion layout animations](https://motion.dev/docs/react-layout-animations) illustrate how layout can preserve visual identity.
- [NumberFlow](https://number-flow.barvian.me/) demonstrates the readability of digit-level transitions.

Morphic implements its own spring loop, layout handoff, SVG geometry and number reels. The model is tuned for interface feedback and makes no claim of fluid simulation.
