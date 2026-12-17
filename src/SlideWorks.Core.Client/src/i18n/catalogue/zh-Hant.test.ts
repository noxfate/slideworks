import { describe, expect, test } from 'vitest';
import { createI18n, icuArguments, type UiLanguage } from '../i18n';
import { languageFiles } from './files';

const LANGUAGE = 'zh-Hant';
const entries = Object.entries(languageFiles[LANGUAGE] as Record<string, string>);
const CATEGORIES = new Intl.PluralRules(LANGUAGE).resolvedOptions().pluralCategories;
const NUMBERS = [0, 1, 2, 5, 21, 1000000];

// A key is the English text, or text_context (the extractor allows no '_' in context-less English).
function format(language: string, key: string, value: unknown): string {
  const split = key.indexOf('_');
  const base = split < 0 ? key : key.slice(0, split);
  const values: Record<string, unknown> = {};
  for (const name of Object.keys(icuArguments(key))) values[name] = value;
  const options = split < 0 ? values : { ...values, context: key.slice(split + 1) };
  return createI18n(language as UiLanguage).t(base, options);
}

function samples(key: string): unknown[] {
  const kinds = Object.values(icuArguments(key));
  return kinds.some((kind) => kind !== 'argument') ? NUMBERS : ['Sam Rivera'];
}

describe('zh-Hant catalogue', () => {
  test('Format_WhenEveryEntryGivenSampleValues_ShouldReturnTheTranslation', () => {
    expect(entries.length).toBe(378);
    for (const [key, translation] of entries) {
      for (const sample of samples(key)) {
        const shown = format(LANGUAGE, key, sample);
        expect(shown, key).not.toBe('');
        if (translation !== key.split('_')[0])
          expect(shown, key).not.toBe(format('en', key, sample));
      }
    }
  });

  test('Format_WhenEntryHasPlaceholders_ShouldLeaveNoBraceOrHash', () => {
    for (const [key] of entries) {
      for (const sample of samples(key)) {
        const text = format(LANGUAGE, key, sample).replace(/<\/?[a-z0-9]+>/g, '');
        expect(text, key).not.toMatch(/[{}#]/);
      }
    }
  });

  test('Plural_WhenEntryIsPlural_ShouldUseTheLanguagesCategories', () => {
    const plurals = entries.filter(([key]) => /plural/.test(key));
    expect(plurals.length).toBeGreaterThan(10);
    for (const [key, translation] of plurals) {
      const used = [...translation.matchAll(/(?:^|[\s{])(zero|one|two|few|many|other)\s*\{/g)].map(
        (match) => match[1],
      );
      expect(used, key).toContain('other');
      for (const category of used) expect(CATEGORIES, key).toContain(category);
    }
  });

  test('Translate_WhenEntryHasNamePlaceholder_ShouldKeepIt', () => {
    const named = entries.filter(([key]) => key.includes('{presenter}'));
    expect(named.length).toBeGreaterThan(10);
    for (const [key] of named)
      expect(format(LANGUAGE, key, 'Sam Rivera'), key).toContain('Sam Rivera');
  });
});
