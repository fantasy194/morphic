'use client';

import { useMorphicDensity } from '../../../primitives/density.js';
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Button, type ButtonProps } from '../button.js';
import { InputGroupContext, type InputGroupLayout } from '../../../primitives/input-group-context.js';
import { Input, type InputProps } from './input.js';
import { cn } from '../../../lib/utils.js';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

/** A composed field surface. Its input keeps all the behavior of Input. */
export interface InputGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Default density for the group's InputGroupInput. Native input size stays numeric. */
  density?: 'default' | 'compact';
}

export type InputGroupInputProps = InputProps;

const addonVariants = cva('mp-input-group__addon mp:flex mp:items-center mp:gap-1.5', {
  variants: {
    align: {
      'inline-start': 'mp-input-group__addon--start',
      'inline-end': 'mp-input-group__addon--end',
    },
  },
  defaultVariants: { align: 'inline-start' },
});

export interface InputGroupAddonProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof addonVariants> {}
export interface InputGroupTextProps extends React.HTMLAttributes<HTMLSpanElement> {}
export interface InputGroupButtonProps extends ButtonProps {}

/**
 * Addons are positioned over the same material as Input, without wrapping the
 * editor in a second input or filter. Measure in local CSS pixels so a scaled
 * host and a custom native-input width keep their alignment.
 */
export const InputGroup = React.forwardRef<HTMLDivElement, InputGroupProps>(function InputGroup(
  { density: requestedDensity, className, children, ...props },
  forwardedRef,
) {
  const density = useMorphicDensity(requestedDensity);
  const root = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(forwardedRef, () => root.current as HTMLDivElement, []);
  const [layout, setLayout] = React.useState<InputGroupLayout>({ density, start: 0, end: 0, stacked: false });

  useLayout(() => {
    const element = root.current;
    if (!element) return;
    let observer: ResizeObserver | undefined;
    const input = () => element.querySelector<HTMLInputElement>('.mp-input-group__input');
    const addons = () => Array.from(element.querySelectorAll<HTMLElement>(':scope > .mp-input-group__addon'));
    const measure = () => {
      const editor = input();
      if (!editor) return;
      const items = addons();
      const start = items.filter((item) => item.dataset.align !== 'inline-end');
      const end = items.filter((item) => item.dataset.align === 'inline-end');
      const width = (item: HTMLElement) => Math.max(item.offsetWidth, item.scrollWidth);
      const startWidth = start.reduce((sum, item) => sum + width(item), 0);
      const endWidth = end.reduce((sum, item) => sum + width(item), 0);
      const available = editor.offsetWidth;
      const field = editor.closest<HTMLElement>('.mp-liquid-field');
      const control = editor.closest<HTMLElement>('.mp-liquid-field__control');
      const actionLayer = control?.querySelector<HTMLElement>('.mp-liquid-field__actions');
      const controlSize =
        Number.parseFloat(getComputedStyle(editor).getPropertyValue('--mp-input-size')) || 48;
      const filter = actionLayer?.querySelector('.mp-fluid-search__filter');
      const edgeFilterWidth = filter && !field?.hasAttribute('data-stacked') ? controlSize : 0;
      const nativeActions = Number(control?.dataset.mpGroupNativeWidth || 0);
      const inputSpace = Number(control?.dataset.mpGroupInputSpace || 0);
      const hasNativeAction = control?.hasAttribute('data-mp-group-has-actions') ?? false;
      // Once the adornments would leave too little room to edit, put them on
      // a wrapping row instead of covering text or controls.
      const compact = controlSize <= 32;
      const stacked =
        items.length > 0 &&
        available > 0 &&
        (startWidth + endWidth + (filter ? controlSize : 0) + (compact ? 72 : 96) > available ||
          (hasNativeAction && nativeActions + endWidth > available - inputSpace - startWidth));
      const rootBox = element.getBoundingClientRect();
      const inputBox = editor.getBoundingClientRect();
      const scaleX = element.offsetWidth ? rootBox.width / element.offsetWidth : 1;
      const scaleY = element.offsetHeight ? rootBox.height / element.offsetHeight : scaleX;
      const x = (inputBox.left - rootBox.left) / (scaleX || 1);
      const y = (inputBox.top - rootBox.top) / (scaleY || 1);
      const inputWidth = inputBox.width / (scaleX || 1);
      const height = inputBox.height / (scaleY || 1);
      const rtl = getComputedStyle(editor).direction === 'rtl';
      const place = (item: HTMLElement, offset: number, atStart: boolean) => {
        const left = atStart !== rtl ? x + offset : x + inputWidth - offset - width(item);
        for (const [name, value] of [
          ['--mp-group-addon-x', `${left}px`],
          ['--mp-group-addon-y', `${y}px`],
          ['--mp-group-addon-height', `${height}px`],
        ]) {
          if (item.style.getPropertyValue(name) !== value) item.style.setProperty(name, value);
        }
      };
      let offset = 0;
      for (const item of start) {
        place(item, offset, true);
        offset += width(item);
      }
      // A filter popover must remain anchored at the material's outer edge.
      offset = edgeFilterWidth;
      for (const item of [...end].reverse()) {
        place(item, offset, false);
        offset += width(item);
      }
      setLayout((previous) =>
        previous.density === density &&
        previous.start === startWidth &&
        previous.end === endWidth &&
        previous.stacked === stacked
          ? previous
          : { density, start: startWidth, end: endWidth, stacked },
      );
    };
    const observe = () => {
      observer?.disconnect();
      const editor = input();
      // Keep the server layout until an editor exists. Switch before measuring;
      // layout effects run before the hydrated frame is painted.
      if (editor && !element.hasAttribute('data-mp-group-ready')) element.dataset.mpGroupReady = '';
      else if (!editor) element.removeAttribute('data-mp-group-ready');
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(measure);
        observer.observe(element);
        if (editor) observer.observe(editor);
        addons().forEach((item) => observer?.observe(item));
      }
      measure();
    };
    observe();
    const includesFilter = (nodes: NodeList) =>
      Array.from(nodes).some(
        (node) =>
          node instanceof Element &&
          (node.matches('.mp-fluid-search__filter') || !!node.querySelector('.mp-fluid-search__filter')),
      );
    const changes = new MutationObserver((records) => {
      if (
        records.some(
          (record) =>
            record.type === 'attributes' ||
            record.target === element ||
            includesFilter(record.addedNodes) ||
            includesFilter(record.removedNodes),
        )
      )
        observe();
    });
    changes.observe(element, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'data-stacked',
        'dir',
        'data-mp-group-native-width',
        'data-mp-group-input-space',
        'data-mp-group-has-actions',
      ],
    });
    // Direction can come from any ancestor, including the document root.
    for (let parent = element.parentElement; parent; parent = parent.parentElement) {
      changes.observe(parent, { attributes: true, attributeFilter: ['dir'] });
    }
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      changes.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [density]);

  return (
    <InputGroupContext.Provider value={layout}>
      <div
        role="group"
        {...props}
        ref={root}
        data-slot={(props as { 'data-slot'?: string })['data-slot'] ?? 'input-group'}
        data-density={density}
        data-stacked={layout.stacked ? '' : undefined}
        className={cn('mp-input-group mp:relative mp:w-full mp:min-w-0', className)}
      >
        {children}
      </div>
    </InputGroupContext.Provider>
  );
});

/** The same native editor, value handling and material as Input. */
export const InputGroupInput = React.forwardRef<HTMLInputElement, InputGroupInputProps>(
  function InputGroupInput({ className, ...props }, ref) {
    return (
      <Input
        {...props}
        ref={ref}
        data-slot={(props as { 'data-slot'?: string })['data-slot'] ?? 'input-group-control'}
        className={cn('mp-input-group__input', className)}
      />
    );
  },
);

/** Supplement the editor with text, an icon, or an independently named action. */
export const InputGroupAddon = React.forwardRef<HTMLDivElement, InputGroupAddonProps>(
  function InputGroupAddon({ align = 'inline-start', className, onClick, ...props }, ref) {
    const actualAlign = align === 'inline-end' ? 'inline-end' : 'inline-start';
    return (
      <div
        {...props}
        ref={ref}
        data-slot={(props as { 'data-slot'?: string })['data-slot'] ?? 'input-group-addon'}
        data-align={actualAlign}
        className={cn(addonVariants({ align: actualAlign }), className)}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          const target = event.target;
          const interactive =
            target instanceof Element &&
            target.closest('button, a, input, textarea, select, [role="button"], [tabindex]');
          if (interactive && event.currentTarget.contains(interactive)) return;
          event.currentTarget.parentElement
            ?.querySelector<HTMLInputElement>('.mp-input-group__input')
            ?.focus();
        }}
      />
    );
  },
);

export const InputGroupText = React.forwardRef<HTMLSpanElement, InputGroupTextProps>(function InputGroupText(
  { className, ...props },
  ref,
) {
  return (
    <span
      {...props}
      ref={ref}
      data-slot={(props as { 'data-slot'?: string })['data-slot'] ?? 'input-group-text'}
      className={cn(
        'mp-input-group__text mp:inline-flex mp:items-center mp:text-muted-foreground',
        className,
      )}
    />
  );
});

/** A compact Morphic Button for a group addon; its action remains independently focusable. */
export const InputGroupButton = React.forwardRef<HTMLButtonElement, InputGroupButtonProps>(
  function InputGroupButton({ className, size = 'compact', variant = 'ghost', ...props }, ref) {
    return (
      <Button
        {...props}
        ref={ref}
        size={size}
        variant={variant}
        data-slot={(props as { 'data-slot'?: string })['data-slot'] ?? 'input-group-button'}
        className={cn('mp-input-group__button', className)}
      />
    );
  },
);
