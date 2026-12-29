'use client';

import * as React from 'react';
import { Composer, type ComposerProps, type ComposerSuggestion } from './composer.js';

/** Compatibility type for a composer whose suggestions are always supplied. */
export interface AIComposerProps extends ComposerProps {
  suggestions: readonly ComposerSuggestion[];
}

/** A composer with suggestions, retained for existing applications. */
export const AIComposer = React.forwardRef<HTMLTextAreaElement, AIComposerProps>(
  function AIComposer(props, ref) {
    return <Composer {...props} ref={ref} />;
  },
);
