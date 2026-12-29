'use client';

import { useCellDraft } from './table-drafts.js';
import { feedbackKeyboard } from '../../../motion/feedback.js';

import * as React from 'react';
import { cornerStyle } from '../../../lib/geometry/corners.js';
import { useMotion, useSpringEffect } from '../../../motion/provider.js';
import { Icon } from '../../../primitives/icon.js';
import { Tooltip } from '../../ui/tooltip.js';
import { cn } from '../../../lib/utils.js';

const useClientLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;
const cellActionClassName =
  'mp-data-cell__action mp:relative mp:isolate mp:grid mp:flex-[0_0_32px] mp:place-items-center mp:w-[32px] mp:h-[34px] mp:m-0 mp:p-0 mp:border-0 mp:text-muted-foreground mp:bg-transparent mp:cursor-pointer';
const cellFieldClassName = 'mp:flex-[1_1_0] mp:min-w-0 mp:px-[6px] mp:text-inherit';
const cellMessageClassName =
  'mp-data-cell__message mp:block mp:pt-[2px] mp:px-[6px] mp:pb-[4px] mp:text-muted-foreground mp:text-[0.75rem] mp:leading-[1.35] mp:[overflow-wrap:anywhere]';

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
      data-slot="table-cell-editor"
      className={cn(
        'mp-data-cell mp:block mp:min-w-0 mp:text-foreground mp:font-sans mp:text-[0.875rem]',
        className,
      )}
      style={cornerStyle(superellipse)}
      data-editing={editing || undefined}
      data-disabled={disabled || undefined}
      data-mp-reduced={reducedMotion || undefined}
    >
      <span
        data-slot="table-cell-control"
        className="mp-data-cell__control mp:relative mp:isolate mp:flex mp:items-center mp:min-w-0 mp:min-h-[38px]"
        aria-busy={pending || undefined}
      >
        <span className="mp-data-cell__surface" aria-hidden="true" />
        {editing ? (
          <>
            <input
              ref={input}
              data-slot="table-cell-input"
              className={cn(
                'mp-data-cell__input mp:block mp:w-0 mp:h-[34px] mp:m-0 mp:border-0 mp:bg-transparent',
                cellFieldClassName,
              )}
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
            {/* The edit trigger's hover and dismissal state belongs to the previous action. */}
            <Tooltip key="save" content={copy.save}>
              <button
                type="button"
                data-slot="table-cell-save"
                className={cn(cellActionClassName, 'mp-data-cell__save')}
                aria-label={copy.save}
                disabled={disabled || pending}
                onClick={(event) => {
                  event.stopPropagation();
                  keyboardReturn.current = event.detail === 0;
                  commit(true);
                }}
              >
                <span className="mp-data-cell__action-surface" aria-hidden="true" />
                <Icon name="check" size={16} />
              </button>
            </Tooltip>
            <Tooltip content={copy.cancel}>
              <button
                type="button"
                data-slot="table-cell-cancel"
                className={cellActionClassName}
                aria-label={copy.cancel}
                disabled={disabled || pending}
                onClick={(event) => {
                  event.stopPropagation();
                  keyboardReturn.current = event.detail === 0;
                  cancel();
                }}
              >
                <span className="mp-data-cell__action-surface" aria-hidden="true" />
                <Icon name="x" size={16} />
              </button>
            </Tooltip>
            <span className="mp-data-cell__sr mp:sr-only" id={hintId}>
              {copy.hint}
            </span>
          </>
        ) : (
          <>
            <span
              data-slot="table-cell-value"
              className={cn(
                'mp-data-cell__value mp:block mp:overflow-hidden mp:text-ellipsis mp:whitespace-nowrap',
                cellFieldClassName,
              )}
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
            <Tooltip content={copy.edit}>
              <button
                type="button"
                ref={editButton}
                data-slot="table-cell-edit"
                className={cn(cellActionClassName, 'mp-data-cell__edit')}
                aria-label={copy.edit}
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
                <Icon name="pencil" size={16} />
              </button>
            </Tooltip>
          </>
        )}
      </span>
      {pending && (
        <span data-slot="table-cell-message" className={cellMessageClassName} role="status">
          {copy.pending}
        </span>
      )}
      {error && (
        <span
          data-slot="table-cell-error"
          className={cn(cellMessageClassName, 'mp-data-cell__error')}
          id={errorId}
          role="alert"
        >
          {error}
        </span>
      )}
    </span>
  );
}
