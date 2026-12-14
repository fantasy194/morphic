import { useState } from 'react';
import { Input } from '@fantasy194/morphic';

export default function Example() {
  const [name, setName] = useState('');
  return (
    <Input
      label="Collection name"
      name="collection"
      value={name}
      onChange={(event) => setName(event.target.value)}
      placeholder="Evening mix"
      hint="Up to 24 characters"
      error={name.length > 24 ? 'Try a shorter name.' : undefined}
    />
  );
}
