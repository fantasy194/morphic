import { useState } from 'react';
import { Checkbox, MorphingPopover } from '@fantasy194/morphic';

export default function Example() {
  const [pinned, setPinned] = useState(true);
  return (
    <MorphingPopover title="Filter tracks" trigger="More filters">
      <Checkbox label="Favorites only" checked={pinned} onCheckedChange={setPinned} />
    </MorphingPopover>
  );
}
