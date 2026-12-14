import { useState } from 'react';
import { MagneticButton, RollingNumber } from '@fantasy194/morphic';

export default function Example() {
  const [stars, setStars] = useState(24);
  return (
    <MagneticButton onClick={() => setStars((n) => n + 1)}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
        <path d="M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2Z" fill="currentColor" />
      </svg>
      Star <RollingNumber value={stars} />
    </MagneticButton>
  );
}
