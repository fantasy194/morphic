'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentPropsWithoutRef } from 'react';
import { useSpring } from './motion.js';

/**
 * A formatted number whose individual digits roll when the value changes.
 *
 * The accessible text updates with `value` and does not wait for the visual
 * springs to settle. Place the component in a live region when updates need
 * to be announced; it does not announce frequent changes on its own.
 */
export interface RollingNumberProps extends Omit<ComponentPropsWithoutRef<'span'>, 'children' | 'prefix'> {
  value: number;
  locale?: string | string[];
  format?: Intl.NumberFormatOptions;
  /** Delay in milliseconds between adjacent digit positions. Defaults to 18. */
  stagger?: number;
  prefix?: string;
  suffix?: string;
}

type NumberPart = Intl.NumberFormatPart;
type DigitPart = 'integer' | 'fraction' | 'exponentInteger';
type DisplayToken =
  | { kind: 'digit'; key: string; digit: number; rank: number }
  | { kind: 'literal'; key: string; text: string; partType: NumberPart['type']; isolateLtr?: boolean };

const decimalDigit = (n: number) => ((n % 10) + 10) % 10;
const useClientLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Preserve the exact output of Intl, including its sign, separators, currency,
 * bidirectional marks, and locale-specific numerals. Place keys are counted
 * from the decimal point so inserting a grouping separator does not reset an
 * existing digit's animation.
 */
function splitParts(parts: NumberPart[], glyphs: string[]): DisplayToken[] {
  const toDigit = new Map(glyphs.map((glyph, digit) => [glyph, digit]));
  const count = (type: DigitPart) =>
    parts
      .filter((part) => part.type === type)
      .reduce((total, part) => total + Array.from(part.value).length, 0);

  const integerCount = count('integer');
  const fractionCount = count('fraction');
  const exponentCount = count('exponentInteger');
  let integerIndex = 0;
  let fractionIndex = 0;
  let exponentIndex = 0;
  const result: DisplayToken[] = [];

  parts.forEach((part, partIndex) => {
    if (part.type !== 'integer' && part.type !== 'fraction' && part.type !== 'exponentInteger') {
      result.push({
        kind: 'literal',
        key: `literal-${partIndex}`,
        text: part.value,
        partType: part.type,
        // Keep multi-character Latin currency codes, such as US$, together in
        // RTL text. Digits themselves remain grouped in their original order.
        isolateLtr: part.type === 'currency' && /[A-Za-z]/.test(part.value),
      });
      return;
    }

    Array.from(part.value).forEach((glyph, glyphIndex) => {
      let place: number;
      let rank: number;
      let prefix: string;
      if (part.type === 'integer') {
        place = integerCount - ++integerIndex;
        rank = place + fractionCount;
        prefix = 'integer';
      } else if (part.type === 'fraction') {
        place = fractionIndex++;
        rank = fractionCount - place - 1;
        prefix = 'fraction';
      } else {
        place = exponentCount - ++exponentIndex;
        rank = place;
        prefix = 'exponent';
      }
      const digit = toDigit.get(glyph);
      if (digit === undefined) {
        // An unfamiliar numbering system must still render the Intl output.
        result.push({
          kind: 'literal',
          key: `unmapped-${partIndex}-${glyphIndex}`,
          text: glyph,
          partType: part.type,
        });
      } else {
        result.push({ kind: 'digit', key: `${prefix}-${place}`, digit, rank });
      }
    });
  });
  return result;
}

function makeGlyphs(locale: string | string[] | undefined, numberingSystem: string): string[] {
  const formatter = new Intl.NumberFormat(locale, {
    numberingSystem,
    useGrouping: false,
    maximumFractionDigits: 0,
  });
  return Array.from({ length: 10 }, (_, digit) =>
    formatter
      .formatToParts(digit)
      .filter((part) => part.type === 'integer')
      .map((part) => part.value)
      .join(''),
  );
}

type DigitWheelProps = {
  digit: number;
  glyphs: string[];
  direction: number;
  delay: number;
};

function DigitWheel({ digit, glyphs, direction, delay }: DigitWheelProps) {
  // The spring's target lives on an unbounded wheel. This preserves the
  // direction across 9→0 and 0→9 without resetting an in-flight spring.
  const [target, setTarget] = useState(digit);
  const previousDigit = useRef(digit);
  const position = useSpring(target, { delay });
  const currentPosition = useRef(position);
  useClientLayoutEffect(() => {
    currentPosition.current = position;
  }, [position]);

  useClientLayoutEffect(() => {
    if (previousDigit.current === digit) return;
    previousDigit.current = digit;
    // Choose a new turn from the *current* position. If the value reverses
    // while a wheel is moving, it can reverse immediately instead of first
    // travelling towards the now-obsolete target.
    const current = currentPosition.current;
    const firstTurn = Math.floor(current / 10) * 10 + digit;
    const nearestTurn = firstTurn + Math.round((current - firstTurn) / 10) * 10;
    let next = nearestTurn;
    // Small spring overshoot should settle on the nearby digit, not spin an
    // extra revolution merely to preserve direction.
    if (Math.abs(nearestTurn - current) > 0.15) {
      if (direction > 0 && next < current) next += 10;
      if (direction < 0 && next > current) next -= 10;
    }
    setTarget(next);
  }, [digit, direction]);

  const base = Math.floor(position);
  const offset = position - base;

  return (
    <span className="mp-rolling-digit">
      <span className="mp-rolling-measure">
        {glyphs.map((glyph, index) => (
          <span key={index}>{glyph}</span>
        ))}
      </span>
      <span className="mp-rolling-viewport">
        <span className="mp-rolling-track" style={{ transform: `translateY(-${1 + offset}em)` }}>
          {[-1, 0, 1].map((step) => (
            <span key={step}>{glyphs[decimalDigit(base + step)]}</span>
          ))}
        </span>
      </span>
    </span>
  );
}

export function RollingNumber({
  value,
  locale = 'en-US',
  format,
  stagger = 18,
  prefix = '',
  suffix = '',
  className,
  ...spanProps
}: RollingNumberProps) {
  const formatter = useMemo(() => new Intl.NumberFormat(locale, format), [locale, format]);
  const glyphs = useMemo(
    () => makeGlyphs(locale, formatter.resolvedOptions().numberingSystem),
    [locale, formatter],
  );
  const parts = formatter.formatToParts(value);
  const formatted = parts.map((part) => part.value).join('');
  const tokens = splitParts(parts, glyphs);
  const firstDigit = tokens.findIndex((token) => token.kind === 'digit');
  let lastDigit = -1;
  tokens.forEach((token, index) => {
    if (token.kind === 'digit') lastDigit = index;
  });
  let groupStart = firstDigit;
  let groupEnd = lastDigit;
  if (firstDigit >= 0) {
    const prefixCurrency = tokens.findIndex(
      (token, index) =>
        index < firstDigit &&
        token.kind === 'literal' &&
        token.partType === 'currency' &&
        !/[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(token.text),
    );
    if (
      prefixCurrency >= 0 &&
      tokens
        .slice(prefixCurrency + 1, firstDigit)
        .every((token) => token.kind === 'literal' && token.partType === 'literal')
    ) {
      groupStart = prefixCurrency;
    }
    const compactSuffix = tokens.findIndex(
      (token, index) =>
        index > lastDigit &&
        token.kind === 'literal' &&
        token.partType === 'compact' &&
        /[A-Za-z]/.test(token.text),
    );
    if (
      compactSuffix >= 0 &&
      tokens
        .slice(lastDigit + 1, compactSuffix)
        .every((token) => token.kind === 'literal' && token.partType === 'literal')
    ) {
      groupEnd = compactSuffix;
    }
  }
  const previousValue = useRef(value);
  const direction =
    Number.isFinite(value) && Number.isFinite(previousValue.current)
      ? Math.sign(Math.abs(value) - Math.abs(previousValue.current))
      : 0;
  useEffect(() => {
    previousValue.current = value;
  }, [value]);
  const delay = Number.isFinite(stagger) ? Math.max(0, stagger) : 0;
  const renderToken = (token: DisplayToken) =>
    token.kind === 'literal' ? (
      token.isolateLtr ? (
        <bdi key={token.key} dir="ltr">
          {token.text}
        </bdi>
      ) : (
        <span key={token.key}>{token.text}</span>
      )
    ) : (
      <DigitWheel
        key={token.key}
        digit={token.digit}
        glyphs={glyphs}
        direction={direction}
        delay={delay * token.rank}
      />
    );

  return (
    <span {...spanProps} className={['mp-rolling-number', className].filter(Boolean).join(' ')}>
      <span className="mp-rolling-sr">
        {prefix}
        {formatted}
        {suffix}
      </span>
      <span className="mp-rolling-visual" aria-hidden="true">
        {prefix}
        {firstDigit < 0 ? (
          tokens.map(renderToken)
        ) : (
          <>
            {tokens.slice(0, groupStart).map(renderToken)}
            <span className="mp-rolling-bidi-marker">{glyphs[0]}</span>
            <span className="mp-rolling-digits" dir="ltr">
              {tokens.slice(groupStart, groupEnd + 1).map(renderToken)}
            </span>
            <span className="mp-rolling-bidi-marker">{glyphs[0]}</span>
            {tokens.slice(groupEnd + 1).map(renderToken)}
          </>
        )}
        {suffix}
      </span>
      <span className="mp-rolling-selectable" aria-hidden="true">
        {prefix}
        {formatted}
        {suffix}
      </span>
    </span>
  );
}
