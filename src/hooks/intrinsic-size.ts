'use client';

import * as React from 'react';
import { createSpring } from '../core/index.js';

const useLayout = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect;

interface IntrinsicSizeOptions {
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  reducedMotion: boolean;
  stiffness: number;
  damping: number;
  style?: React.CSSProperties;
}

interface Size {
  width: number;
  height: number;
  horizontalExtra: number;
  verticalExtra: number;
  singleLine: boolean;
}

/**
 * One owner per label. A Button measures its whole surface, including any icon
 * and padding. Standalone TextTransition measures its own intrinsic bounds.
 * CSS chooses the first size and resumes ownership when the springs settle.
 */
export function useIntrinsicSize(
  rootRef: React.RefObject<HTMLElement | null>,
  options: IntrinsicSizeOptions,
  buttonContent?: React.RefObject<HTMLSpanElement | null>,
): void {
  const optionsRef = React.useRef(options);
  const measureRef = React.useRef<(() => void) | undefined>(undefined);

  useLayout(() => {
    // Only committed props may drive an observer callback.
    optionsRef.current = options;
  });

  useLayout(() => {
    const root = rootRef.current;
    const content = buttonContent?.current;
    if (!root) return;
    if (!buttonContent && root.closest('.mp-button__content')) {
      root.setAttribute('data-mp-size-owner', 'button');
      return () => root.removeAttribute('data-mp-size-owner');
    }

    // Computed sizes are in layout coordinates even beneath a scaled ancestor.
    const readSize = (): Size => {
      const style = getComputedStyle(root);
      const contentStyle = content ? getComputedStyle(content) : style;
      const number = (part: string) => Number.parseFloat(part) || 0;
      const horizontalExtra =
        style.boxSizing === 'border-box'
          ? 0
          : number(style.paddingLeft) +
            number(style.paddingRight) +
            number(style.borderLeftWidth) +
            number(style.borderRightWidth);
      const verticalExtra =
        style.boxSizing === 'border-box'
          ? 0
          : number(style.paddingTop) +
            number(style.paddingBottom) +
            number(style.borderTopWidth) +
            number(style.borderBottomWidth);
      const lineHeight = number(contentStyle.lineHeight) || number(contentStyle.fontSize) * 1.2;
      const singleLineHeight = Math.max(
        number(contentStyle.minHeight),
        lineHeight + number(contentStyle.paddingTop) + number(contentStyle.paddingBottom),
      );
      return {
        width: number(style.width) + horizontalExtra,
        height: number(style.height) + verticalExtra,
        horizontalExtra,
        verticalExtra,
        singleLine: number(contentStyle.height) <= singleLineHeight + 1,
      };
    };

    let previous = readSize();
    let target = previous;
    let start = previous;
    let animatedWidth: string | undefined;
    let animatedHeight: string | undefined;
    let originalWidth = '';
    let originalHeight = '';
    let originalWidthPriority = '';
    let originalHeightPriority = '';
    let active = false;
    let animateWidth = false;
    let animateHeight = false;
    const widthSpring = createSpring(previous.width, { precision: 0.05 });
    const heightSpring = createSpring(previous.height, { precision: 0.05 });

    const restore = () => {
      // A caller can supply a size during the transition. In that case React
      // has replaced our value and it must remain untouched.
      if (animatedWidth !== undefined && root.style.width === animatedWidth) {
        if (originalWidth) root.style.setProperty('width', originalWidth, originalWidthPriority);
        else root.style.removeProperty('width');
      }
      if (animatedHeight !== undefined && root.style.height === animatedHeight) {
        if (originalHeight) root.style.setProperty('height', originalHeight, originalHeightPriority);
        else root.style.removeProperty('height');
      }
      animatedWidth = undefined;
      animatedHeight = undefined;
      if (content) root.style.removeProperty('--mp-button-label-opacity');
      root.removeAttribute('data-mp-resizing');
      root.removeAttribute('data-mp-single-line');
    };

    const paint = () => {
      if (!active) return;
      if (animateWidth) {
        root.style.width = `${Math.max(0, widthSpring.value - target.horizontalExtra)}px`;
        animatedWidth = root.style.width;
      }
      if (animateHeight) {
        root.style.height = `${Math.max(0, heightSpring.value - target.verticalExtra)}px`;
        animatedHeight = root.style.height;
      }
      if (content) {
        // Reveal the new label as the material makes room. The text stays sharp,
        // and remains the native button's accessible name throughout.
        const progress = (value: number, from: number, to: number) =>
          to > from ? Math.max(0, Math.min(1, (value - from) / (to - from))) : 1;
        const available = Math.min(
          progress(widthSpring.value, start.width, target.width),
          progress(heightSpring.value, start.height, target.height),
        );
        root.style.setProperty(
          '--mp-button-label-opacity',
          String(Math.max(0, Math.min(1, (available - 0.35) / 0.6))),
        );
      }
      if (widthSpring.value === widthSpring.target && heightSpring.value === heightSpring.target) {
        active = false;
        previous = target;
        restore();
      }
    };
    const unsubscribeWidth = widthSpring.subscribe(paint);
    const unsubscribeHeight = heightSpring.subscribe(paint);

    const measure = () => {
      const settings = optionsRef.current;
      const fixed = (value: string | number | undefined) => {
        if (value == null) return false;
        if (typeof value !== 'string') return true;
        const keyword = value.trim().toLowerCase();
        return (
          !['auto', 'fit-content', 'max-content', 'min-content'].includes(keyword) &&
          !keyword.startsWith('fit-content(')
        );
      };
      const fixedWidth = fixed(settings.style?.width) || settings.style?.inlineSize != null;
      const fixedHeight = fixed(settings.style?.height) || settings.style?.blockSize != null;
      const savedWidth =
        animatedWidth !== undefined && root.style.width === animatedWidth ? animatedWidth : undefined;
      const savedHeight =
        animatedHeight !== undefined && root.style.height === animatedHeight ? animatedHeight : undefined;
      if (active && animatedWidth !== undefined && savedWidth === undefined) {
        originalWidth = root.style.getPropertyValue('width');
        originalWidthPriority = root.style.getPropertyPriority('width');
        animatedWidth = undefined;
      }
      if (active && animatedHeight !== undefined && savedHeight === undefined) {
        originalHeight = root.style.getPropertyValue('height');
        originalHeightPriority = root.style.getPropertyPriority('height');
        animatedHeight = undefined;
      }
      const wasResizing = root.hasAttribute('data-mp-resizing');
      // CSS measures wrapping, min/max constraints and flex/grid sizing without
      // the animated values or the temporary clipping around the contents.
      if (savedWidth !== undefined) {
        if (originalWidth) root.style.setProperty('width', originalWidth, originalWidthPriority);
        else root.style.removeProperty('width');
      }
      if (savedHeight !== undefined) {
        if (originalHeight) root.style.setProperty('height', originalHeight, originalHeightPriority);
        else root.style.removeProperty('height');
      }
      if (wasResizing) root.removeAttribute('data-mp-resizing');
      const natural = readSize();
      if (wasResizing) root.setAttribute('data-mp-resizing', '');
      if (savedWidth !== undefined) root.style.width = savedWidth;
      if (savedHeight !== undefined) root.style.height = savedHeight;

      if (
        settings.disabled ||
        settings.reducedMotion ||
        (content && (natural.width <= 0 || natural.height <= 0))
      ) {
        active = false;
        restore();
        previous = target = natural;
        widthSpring.set(natural.width, { immediate: true });
        heightSpring.set(natural.height, { immediate: true });
        return;
      }
      if (content && (previous.width <= 0 || previous.height <= 0)) {
        previous = target = natural;
        widthSpring.set(natural.width, { immediate: true });
        heightSpring.set(natural.height, { immediate: true });
        return;
      }
      if (
        active &&
        Math.abs(natural.width - target.width) < 0.1 &&
        Math.abs(natural.height - target.height) < 0.1 &&
        !fixedWidth &&
        !fixedHeight
      )
        return;
      if (
        !active &&
        Math.abs(natural.width - previous.width) < 0.1 &&
        Math.abs(natural.height - previous.height) < 0.1
      ) {
        previous = target = natural;
        widthSpring.set(natural.width, { immediate: true });
        heightSpring.set(natural.height, { immediate: true });
        return;
      }

      const configuration = { stiffness: settings.stiffness, damping: settings.damping, precision: 0.05 };
      widthSpring.configure(configuration);
      heightSpring.configure(configuration);
      if (!active) {
        originalWidth = root.style.getPropertyValue('width');
        originalHeight = root.style.getPropertyValue('height');
        originalWidthPriority = root.style.getPropertyPriority('width');
        originalHeightPriority = root.style.getPropertyPriority('height');
        widthSpring.set(previous.width, { immediate: true });
        heightSpring.set(previous.height, { immediate: true });
      }
      start = { ...natural, width: widthSpring.value, height: heightSpring.value };
      target = natural;
      const widthChanged = Math.abs(target.width - start.width) >= 0.1;
      const heightChanged = Math.abs(target.height - start.height) >= 0.1;
      // Keep both dimensions fixed to the springs while either is moving.
      // Otherwise an intermediate line wrap can momentarily enlarge a button
      // whose final height is unchanged.
      animateWidth = !fixedWidth && (widthChanged || heightChanged);
      animateHeight = !fixedHeight && (heightChanged || widthChanged);
      if (!animateWidth && !animateHeight) {
        active = false;
        restore();
        previous = target;
        widthSpring.set(target.width, { immediate: true });
        heightSpring.set(target.height, { immediate: true });
        return;
      }

      // Retarget both springs before enabling the subscriber so an immediately
      // settled dimension cannot finish the transition prematurely.
      active = false;
      if (animateWidth) widthSpring.set(target.width);
      else widthSpring.set(target.width, { immediate: true });
      if (animateHeight) heightSpring.set(target.height);
      else heightSpring.set(target.height, { immediate: true });
      active = true;
      root.setAttribute('data-mp-resizing', '');
      if (target.singleLine) root.setAttribute('data-mp-single-line', '');
      else root.removeAttribute('data-mp-single-line');
      paint();
    };
    measureRef.current = measure;

    // A child can update text without rerendering Button. MutationObserver
    // catches that case without a polling loop.
    const mutations =
      !content || typeof MutationObserver === 'undefined' ? null : new MutationObserver(measure);
    if (content) mutations?.observe(content, { childList: true, characterData: true, subtree: true });
    // External layout changes establish a fresh baseline rather than animating.
    const resize =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (!active) previous = readSize();
          });
    resize?.observe(root);

    return () => {
      measureRef.current = undefined;
      mutations?.disconnect();
      resize?.disconnect();
      unsubscribeWidth();
      unsubscribeHeight();
      widthSpring.destroy();
      heightSpring.destroy();
      restore();
    };
  }, [rootRef, buttonContent]);

  useLayout(() => {
    measureRef.current?.();
  }, [
    options.children,
    options.className,
    options.disabled,
    options.reducedMotion,
    options.stiffness,
    options.damping,
    options.style?.width,
    options.style?.inlineSize,
    options.style?.height,
    options.style?.blockSize,
  ]);
}
