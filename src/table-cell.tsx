'use client';

import { useCellDraft } from './table-drafts.js';
import { feedbackKeyboard } from './feedback.js';

import * as React from 'react';
import { cornerStyle } from './corners.js';
import { useMotion, useSpringEffect } from './motion.js';

const useClientLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

export interface MorphicCellProps {
  /** The name of the field, for example “Task title”. */
  label: string;
  /** The value confirmed by the host. */
  value: string;
  /**
   * Requests a change. Return false or reject to keep the editor open.
   * The host supplies the confirmed value through the value prop.
   */
  onCommit: (value: string) => boolean | void | Promise<boolean | void>;
  /** Return a message to prevent a change from being submitted. */
  validate?: (value: string) => string | undefined;
  language?: 'en' | 'zh';
  disabled?: boolean;
  /** Optional display for the confirmed value. The editor always uses value. */
  children?: React.ReactNode;
  className?: string;
}

function EditIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M3 11.8 3.5 9l6.9-6.9a1.6 1.6 0 0 1 2.3 2.3l-6.9 6.9-2.8.5Z" />
      <path d="m9.4 3.1 3.5 3.5" />
    </svg>
  );
}

function SaveIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="m3.2 8.1 3.1 3.1 6.5-6.5" />
    </svg>
  );
}

function CancelIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="m4.3 4.3 7.4 7.4M11.7 4.3l-7.4 7.4" />
    </svg>
  );
}

/**
 * Edit a single value in place without scaling the text or changing it before
 * the host accepts the request. Enter saves, Escape cancels and blur leaves a
 * changed draft available. Use the native edit button for touch and keyboard.
 */
export function MorphicCell({
  label,
  value,
  onCommit,
  validate,
  language = 'en',
  disabled = false,
  children,
  className,
}: MorphicCellProps) {
  const { superellipse, reducedMotion } = useMotion();
  const root = React.useRef<HTMLSpanElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const editButton = React.useRef<HTMLButtonElement>(null);
  const beginFocus = React.useRef(false);
  const composing = React.useRef(false);
  const returnFocus = React.useRef(false);
  const keyboardReturn = React.useRef(false);
  const pendingFocus = React.useRef(false);
  const latestValue = React.useRef(value);
  latestValue.current = value;
  const beforeClose = React.useCallback(() => {
    const host = root.current;
    returnFocus.current = !!host?.contains(host.ownerDocument.activeElement);
    composing.current = false;
  }, []);
  const { session, state } = useCellDraft(beforeClose);
  const editing = state !== null;
  const draft = state?.text ?? value;
  const pending = !!state?.pending;
  const error = state?.error;
  const generatedId = React.useId();
  const hintId = generatedId + '-hint';
  const errorId = generatedId + '-error';
  const isChinese = language === 'zh';
  const copy = isChinese
    ? {
        edit: '编辑' + label,
        save: '保存' + label,
        cancel: '取消编辑' + label,
        pending: '正在保存…',
        failed: '保存失败，请重试。',
        hint: '按 Enter 保存，按 Escape 取消。离开后草稿会保留。',
      }
    : {
        edit: 'Edit ' + label,
        save: 'Save ' + label,
        cancel: 'Cancel editing ' + label,
        pending: 'Saving…',
        failed: 'Could not save. Try again.',
        hint: 'Press Enter to save or Escape to cancel. The draft remains when focus leaves.',
      };

  useSpringEffect(
    editing ? 1 : 0,
    (progress) => root.current?.style.setProperty('--mp-cell-shape', String(progress)),
    { precision: 0.001 },
  );

  useClientLayoutEffect(() => {
    if (editing && beginFocus.current) {
      beginFocus.current = false;
      input.current?.focus();
      const length = input.current?.value.length ?? 0;
      input.current?.setSelectionRange(length, length);
    } else if (!editing) {
      if (returnFocus.current) {
        returnFocus.current = false;
        const target = editButton.current;
        if (keyboardReturn.current) target?.setAttribute('data-mp-return-focus', '');
        target?.focus();
        if (target && target.ownerDocument.activeElement !== target) {
          target.removeAttribute('data-mp-return-focus');
        }
      }
      keyboardReturn.current = false;
    }
  }, [editing]);

  useClientLayoutEffect(() => {
    if (pending && pendingFocus.current) {
      pendingFocus.current = false;
      input.current?.focus();
    }
  }, [pending]);

  function begin() {
    if (disabled || session.read()) return;
    keyboardReturn.current = false;
    beginFocus.current = true;
    session.write({ text: latestValue.current });
  }

  function close() {
    session.write(null);
  }

  function cancel() {
    if (session.read()?.pending) return;
    close();
  }

  function commit(fromSaveButton = false) {
    if (disabled || session.read()?.pending || composing.current) return;
    const next = input.current?.value ?? draft;
    if (next === latestValue.current) {
      close();
      return;
    }
    try {
      const message = validate?.(next);
      if (message) {
        session.write({ text: next, error: message });
        if (fromSaveButton) input.current?.focus();
        return;
      }
    } catch {
      session.write({ text: next, error: copy.failed });
      if (fromSaveButton) input.current?.focus();
      return;
    }

    const request = { text: next, pending: true };
    session.write(request);
    let asynchronous = false;

    const settle = (accepted: boolean | void) => {
      if (session.read() !== request) return;
      if (accepted === false) {
        session.write({ text: next, error: copy.failed });
        if (fromSaveButton && !asynchronous) input.current?.focus();
      } else {
        close();
      }
    };

    try {
      const result = onCommit(next);
      if (result && typeof (result as Promise<boolean | void>).then === 'function') {
        asynchronous = true;
        // Keep focus within the editor while its action buttons are disabled.
        // A host may resolve later after the user has already focused elsewhere.
        pendingFocus.current =
          fromSaveButton ||
          (typeof document !== 'undefined' && !!root.current?.contains(document.activeElement));
        Promise.resolve(result).then(settle, () => settle(false));
      } else {
        settle(result as boolean | void);
      }
    } catch {
      settle(false);
    }
  }

  return (
    <span
      {...feedbackKeyboard}
      ref={root}
      className={['mp-data-cell', className].filter(Boolean).join(' ')}
      style={cornerStyle(superellipse)}
      data-editing={editing || undefined}
      data-disabled={disabled || undefined}
      data-mp-reduced={reducedMotion || undefined}
    >
      <span className="mp-data-cell__control" aria-busy={pending || undefined}>
        <span className="mp-data-cell__surface" aria-hidden="true" />
        {editing ? (
          <>
            <input
              ref={input}
              className="mp-data-cell__input"
              type="text"
              value={draft}
              disabled={disabled}
              readOnly={pending}
              aria-label={label}
              aria-invalid={error ? true : undefined}
              aria-describedby={hintId + (error ? ' ' + errorId : '')}
              onChange={(event) => {
                session.write({ text: event.currentTarget.value });
              }}
              onCompositionStart={() => {
                composing.current = true;
              }}
              onCompositionEnd={() => {
                composing.current = false;
              }}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
                if (event.key === 'Enter') {
                  event.preventDefault();
                  keyboardReturn.current = true;
                  commit();
                } else if (event.key === 'Escape') {
                  event.preventDefault();
                  keyboardReturn.current = true;
                  cancel();
                }
              }}
            />
            <button
              type="button"
              className="mp-data-cell__action mp-data-cell__save"
              aria-label={copy.save}
              title={copy.save}
              disabled={disabled || pending}
              onClick={(event) => {
                event.stopPropagation();
                keyboardReturn.current = event.detail === 0;
                commit(true);
              }}
            >
              <span className="mp-data-cell__action-surface" aria-hidden="true" />
              <SaveIcon />
            </button>
            <button
              type="button"
              className="mp-data-cell__action"
              aria-label={copy.cancel}
              title={copy.cancel}
              disabled={disabled || pending}
              onClick={(event) => {
                event.stopPropagation();
                keyboardReturn.current = event.detail === 0;
                cancel();
              }}
            >
              <span className="mp-data-cell__action-surface" aria-hidden="true" />
              <CancelIcon />
            </button>
            <span className="mp-data-cell__sr" id={hintId}>
              {copy.hint}
            </span>
          </>
        ) : (
          <>
            <span
              className="mp-data-cell__value"
              onDoubleClick={(event) => {
                const target = event.target as Element;
                if (target.closest('a, button, input, select, textarea, [contenteditable="true"]')) return;
                event.preventDefault();
                event.stopPropagation();
                begin();
              }}
            >
              {children ?? value}
            </span>
            <button
              type="button"
              ref={editButton}
              className="mp-data-cell__action mp-data-cell__edit"
              aria-label={copy.edit}
              title={copy.edit}
              disabled={disabled}
              onBlur={(event) => event.currentTarget.removeAttribute('data-mp-return-focus')}
              onPointerDown={(event) => event.currentTarget.removeAttribute('data-mp-return-focus')}
              onClick={(event) => {
                event.stopPropagation();
                begin();
              }}
              onKeyDown={(event) => {
                if (event.key === 'F2') {
                  event.preventDefault();
                  event.stopPropagation();
                  begin();
                }
              }}
            >
              <span className="mp-data-cell__action-surface" aria-hidden="true" />
              <EditIcon />
            </button>
          </>
        )}
      </span>
      {pending && (
        <span className="mp-data-cell__message" role="status">
          {copy.pending}
        </span>
      )}
      {error && (
        <span className="mp-data-cell__message mp-data-cell__error" id={errorId} role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
