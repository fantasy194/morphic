'use client';

import * as React from 'react';

/** A label for a native control or an accessible name for a composite control. */
export interface FieldLabelProps extends React.HTMLAttributes<HTMLElement> {
  /** Associate a native control. Without this prop, use `id` with `aria-labelledby`. */
  htmlFor?: string;
  /** Display the indicator; the control must also expose its own required state. */
  required?: boolean;
  /** Optional noninteractive visual indicator, hidden from assistive technology. */
  requiredIndicator?: React.ReactNode;
}

/** Keep a field's visible label and optional required indicator together. */
export const FieldLabel = React.forwardRef<HTMLElement, FieldLabelProps>(function FieldLabel(
  { htmlFor, required, requiredIndicator, children, className, ...props },
  ref,
) {
  const content = (
    <>
      {children}
      {required && requiredIndicator != null && requiredIndicator !== false && requiredIndicator !== '' && (
        <span className="mp-field__required-indicator" aria-hidden="true">
          {requiredIndicator}
        </span>
      )}
    </>
  );
  const attributes = { ...props, className: ['mp-field-label', className].filter(Boolean).join(' ') };
  return htmlFor !== undefined ? (
    <label {...attributes} htmlFor={htmlFor} ref={ref as React.Ref<HTMLLabelElement>}>
      {content}
    </label>
  ) : (
    <span {...attributes} ref={ref as React.Ref<HTMLSpanElement>}>
      {content}
    </span>
  );
});
