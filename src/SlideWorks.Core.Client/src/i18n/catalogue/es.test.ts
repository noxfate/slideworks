import { describe, expect, test } from 'vitest';
import { createI18n, icuArguments } from '../i18n';
import { sourceFiles } from './files';
import entries from './es.json' with { type: 'json' };

const translations = entries as Record<string, string>;
const NUMBERS = [0, 1, 2, 5, 21, 1000000];
const NAME = 'Sam Rivera';
const i18n = createI18n('es');
const english = createI18n('en');

const sourceKeys = [...new Set(sourceFiles.flatMap((source) => Object.keys(source.keys)))];

function split(key: string): { base: string; context?: string } {
  const at = key.indexOf('_');
  return at < 0 ? { base: key } : { base: key.slice(0, at), context: key.slice(at + 1) };
}

function valuesFor(key: string, count: number): Record<string, string | number> {
  const values: Record<string, string | number> = {};
  for (const [name, kind] of Object.entries(icuArguments(key))) {
    if (kind === 'plural' || kind === 'number') values[name] = count;
    else if (kind === 'argument') values[name] = NAME;
  }
  return values;
}

function formatted(key: string, count: number, translator = i18n): string {
  const { base, context } = split(key);
  return translator.t(base, { ...valuesFor(base, count), ...(context ? { context } : {}) });
}

describe('es catalogue', () => {
  test('Format_WhenEveryEntryGivenSampleValues_ShouldReturnTheTranslation', () => {
    expect(Object.keys(translations).sort()).toEqual([...sourceKeys].sort());
    for (const key of sourceKeys) {
      for (const count of NUMBERS) {
        const out = formatted(key, count);
        expect(out, key).not.toBe('');
        if (translations[key] !== split(key).base) {
          expect(out, key).not.toBe(formatted(key, count, english));
        }
      }
    }
  });

  test('Format_WhenEntryHasPlaceholders_ShouldLeaveNoBraceOrHash', () => {
    for (const key of sourceKeys) {
      for (const count of NUMBERS) {
        const out = formatted(key, count);
        expect(out, key).not.toMatch(/[{}#]/);
      }
    }
  });

  test('Plural_WhenEntryIsPlural_ShouldUseTheLanguagesCategories', () => {
    const categories = new Set<string>(
      new Intl.PluralRules('es').resolvedOptions().pluralCategories,
    );
    let plurals = 0;
    for (const key of sourceKeys) {
      const text = translations[key];
      if (!Object.values(icuArguments(split(key).base)).includes('plural')) continue;
      plurals += 1;
      expect(categories.has('other')).toBe(true);
      expect(text, key).toMatch(/other\s*\{/);
      for (const match of text.matchAll(/\b(zero|one|two|few|many|other)\s*\{/g)) {
        expect(categories.has(match[1]), `${key}: ${match[1]}`).toBe(true);
      }
    }
    expect(plurals).toBeGreaterThan(0);
  });

  test('Translate_WhenEntryHasNamePlaceholder_ShouldKeepIt', () => {
    let named = 0;
    for (const key of sourceKeys) {
      const args = icuArguments(split(key).base);
      if (!['presenter', 'speaker', 'name'].some((name) => args[name] === 'argument')) continue;
      named += 1;
      expect(formatted(key, 1), key).toContain(NAME);
    }
    expect(named).toBeGreaterThan(0);
  });
});
