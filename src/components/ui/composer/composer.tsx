'use client';

import * as React from 'react';
import { ComposerImplementation } from './composer-implementation.js';

/** A short action label and the text requested for insertion. */
export interface ComposerSuggestion {
  /** Stable and unique within the suggestion list. */
  id: string;
  label: string;
  text: string;
  disabled?: boolean;
}

/** Optional suggestion insertion for a text composer. */
export interface ComposerSuggestions {
  /** Suggestions may be added or removed without replacing the editor. */
  suggestions?: readonly ComposerSuggestion[];
  suggestionsLabel?: string;
  /** Separate a suggestion appended to a nonempty draft. Selection replacements stay literal. */
  appendSeparator?: string;
  /** Called after the draft has accepted an insertion. */
  onSuggestionInsert?: (suggestion: ComposerSuggestion) => void;
  insertedMessage?: string;
  rejectedMessage?: string;
}

/** Native text entry, actions and optional suggestions. */
export interface ComposerProps
  extends
    ComposerSuggestions,
    Omit<
      React.TextareaHTMLAttributes<HTMLTextAreaElement>,
      'value' | 'defaultValue' | 'onChange' | 'onSubmit' | 'children' | 'className' | 'rows'
    > {
  /** Accessible name of the text field. */
  label?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * Called with the untrimmed draft. Returning false or rejecting keeps the
   * draft. A normal return, including an asynchronously resolved void, accepts it.
   */
  onSend: (message: string) => boolean | void | Promise<boolean | void>;
  /** Optional application-defined action represented by the plus button. */
  onAttach?: () => void;
  /** Optional application-defined action. This component never records audio. */
  onVoice?: () => void;
  attachLabel?: string;
  voiceLabel?: string;
  sendLabel?: string;
  sendingLabel?: string;
  errorMessage?: string;
  className?: string;
}

/** A text composer with optional suggestions and a spring-driven send action. */
export const Composer = React.forwardRef<HTMLTextAreaElement, ComposerProps>(function Composer(props, ref) {
  return <ComposerImplementation {...props} ref={ref} />;
});

/** Compatibility type for a composer without suggested prompts. */
export interface ChatComposerProps extends Omit<ComposerProps, keyof ComposerSuggestions> {}

/** A text composer whose action separates from, and rejoins, the input surface. */
export const ChatComposer = React.forwardRef<HTMLTextAreaElement, ChatComposerProps>(
  function ChatComposer(props, ref) {
    return <ComposerImplementation {...props} ref={ref} legacyClassName />;
  },
);
