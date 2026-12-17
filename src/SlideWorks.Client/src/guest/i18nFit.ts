import { expect } from '@playwright/experimental-ct-react';
import type { Page } from 'playwright/test';

// The languages every guest i18n screenshot spec reads in (D15), and how the test titles spell them.
export const LANGS = ['en', 'de', 'th', 'ja'] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_TITLE: Record<Lang, string> = { en: 'En', de: 'De', th: 'Th', ja: 'Ja' };

const CONTROLS =
  'button, a, [role="button"], [role="tab"], [role="option"], [data-chip], [data-tag]';

// Every visible button, tab, chip and tag has room for its own words: nothing inside it is wider or taller than it, and
// the page does not scroll sideways. Measured in the page, so the real fonts and layout decide.
export async function expectEveryControlFits(page: Page) {
  const cramped = await page.evaluate((selector) => {
    const found: string[] = [];
    for (const element of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
      const style = getComputedStyle(element);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      if (element.clientWidth === 0 && element.clientHeight === 0) continue;
      if (
        element.scrollWidth > element.clientWidth + 1 ||
        element.scrollHeight > element.clientHeight + 1
      ) {
        found.push(
          `${element.dataset.testid ?? element.tagName}: ${element.scrollWidth}x${element.scrollHeight} in ${element.clientWidth}x${element.clientHeight} "${(element.textContent ?? '').trim().slice(0, 40)}"`,
        );
      }
    }
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth)
      found.push(`page scrolls sideways by ${root.scrollWidth - root.clientWidth}`);
    return found;
  }, CONTROLS);
  expect(cramped).toEqual([]);
}

// No visible text is an ICU template that was never formatted.
export async function expectNoTemplateText(page: Page) {
  const text = await page.evaluate(() => document.body.innerText);
  expect(text).not.toContain('{');
  expect(text).not.toContain('#}');
}
