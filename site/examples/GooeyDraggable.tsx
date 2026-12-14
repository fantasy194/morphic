import { GooeyDraggable } from '@fantasy194/morphic';

export default function Example() {
  return (
    <GooeyDraggable
      label="Track"
      targetLabel="Playlist"
      messages={{
        separate: 'Drag or tap to add the track',
        attached: 'Track added. Tap to remove it',
        releaseToAttach: 'Release to add the track',
        instructions: 'Arrow keys move, Enter confirms, Escape cancels.',
      }}
    />
  );
}
