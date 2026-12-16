import { expect, type Locator } from '@playwright/test';

// The accessible value updates immediately. Check the visible reels as well
// so stale digits and half-finished motion cannot pass on the text alone.
export async function expectSettledDigits(scope: Locator, values: number[]) {
  await expect
    .poll(() =>
      scope.locator('.mp-rolling-number').evaluateAll((numbers) =>
        numbers.map((number) =>
          Array.from(number.querySelectorAll<HTMLElement>('.mp-rolling-track'), (track) => {
            if (track.style.transform !== 'translateY(-1em)' || track.style.filter) return '?';
            return track.children[1]?.textContent;
          }).join(''),
        ),
      ),
    )
    .toEqual(values.map(String));
}
