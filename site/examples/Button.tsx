import { useState } from 'react';
import { Button } from '@fantasy194/morphic';

export default function Example() {
  const [saved, setSaved] = useState(false);
  return (
    <Button variant={saved ? 'secondary' : 'primary'} aria-pressed={saved} onClick={() => setSaved(!saved)}>
      {saved ? 'Remove bookmark' : 'Bookmark'}
    </Button>
  );
}
