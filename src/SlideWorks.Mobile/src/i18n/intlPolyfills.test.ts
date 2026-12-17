import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';

const source = readFileSync(new URL('./intlPolyfills.ts', import.meta.url), 'utf8');
const imports = [...source.matchAll(/^import\s+'([^']+)';$/gm)].map((m) => m[1]);

const PARTS = ['PluralRules', 'RelativeTimeFormat', 'DisplayNames', 'Locale'] as const;
const original = Object.fromEntries(
  PARTS.map((part) => [part, Object.getOwnPropertyDescriptor(Intl, part)]),
);

// The polyfill packages are plain node_modules files that Node caches, so they run once per process: both tests below share
// one load, made with the four parts deleted, and the real Intl comes back after the last test.
let loaded: Promise<typeof import('@slideworks/core/i18n/i18n')> | undefined;
function loadWithoutIntl() {
  loaded ??= (async () => {
    for (const part of PARTS) delete (Intl as Record<string, unknown>)[part];
    vi.resetModules();
    await import('./intlPolyfills');
    return import('@slideworks/core/i18n/i18n');
  })();
  return loaded;
}

afterAll(() => {
  for (const part of PARTS) Object.defineProperty(Intl, part, original[part]!);
});

describe('intlPolyfills', () => {
  it('intlPolyfills_WhenLoaded_ShouldImportInDependencyOrder', () => {
    const polyfills = imports.filter((path) => path.endsWith('/polyfill.js'));

    expect(polyfills.map((path) => path.split('/')[1])).toEqual([
      'intl-getcanonicallocales',
      'intl-locale',
      'intl-pluralrules',
      'intl-numberformat',
      'intl-relativetimeformat',
      'intl-displaynames',
    ]);
    // Each package's locale data follows its own polyfill and precedes the next one's.
    for (const path of imports.filter((p) => p.includes('/locale-data/'))) {
      const owner = polyfills.findIndex((p) => p.split('/')[1] === path.split('/')[1]);
      expect(owner).toBeGreaterThanOrEqual(0);
      expect(imports.indexOf(path)).toBeGreaterThan(imports.indexOf(polyfills[owner]));
      if (owner + 1 < polyfills.length)
        expect(imports.indexOf(path)).toBeLessThan(imports.indexOf(polyfills[owner + 1]));
    }
  });

  it('intlPolyfills_WhenIntlPartsMissing_ShouldStillFormat', async () => {
    const { languageName, relativeMinutes } = await loadWithoutIntl();

    expect(new Intl.PluralRules('en').select(1)).toBe('one');
    expect(new Intl.PluralRules('th').select(1)).toBe('other');
    expect(relativeMinutes(5, 'en')).toBe('5 min. ago');
    expect(relativeMinutes(5, 'th')).toMatch(/5/);
    expect(languageName('ja', 'th')).toBe('ญี่ปุ่น');
  });

  it('intlPolyfills_WhenZhHansOrZhHant_ShouldPluraliseWithZhData', async () => {
    await loadWithoutIntl();

    expect(new Intl.PluralRules('zh-Hans').select(1)).toBe('other');
    expect(new Intl.PluralRules('zh-Hant').select(1)).toBe('other');
    expect(new Intl.PluralRules('yue').select(1)).toBe('other');
  });
});
