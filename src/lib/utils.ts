import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Only resolve conflicts in our utility namespace. Host CSS and unprefixed
// Tailwind classes are owned by the application and must survive unchanged.
const merge = extendTailwindMerge({
  prefix: 'mp',
  extend: {
    theme: {
      spacing: ['control', 'control-sm', 'field', 'field-sm'],
      text: ['caption', 'label', 'body', 'title', 'note', 'control-sm', 'copy', 'control'],
      leading: ['control', 'label', 'copy'],
      'font-weight': ['emphasis'],
    },
  },
});

/** Combine conditional classes, keeping the last conflicting Morphic utility. */
export function cn(...values: ClassValue[]): string {
  return merge(clsx(values));
}
