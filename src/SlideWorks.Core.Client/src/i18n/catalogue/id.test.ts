import { describe, expect, test } from 'vitest';
import { createI18n, icuArguments } from '../i18n';
import translations from './id.json' with { type: 'json' };

const entries = Object.entries(translations as Record<string, string>);
const i18n = createI18n('id');

// A context key ('Off_captions switch') is looked up as its base word plus the context.
function translate(key: string, values: Record<string, unknown>): string {
  const at = key.indexOf('_');
  return at < 0
    ? i18n.t(key, values)
    : i18n.t(key.slice(0, at), { ...values, context: key.slice(at + 1) });
}

function sampleValues(english: string, count: number): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [name, kind] of Object.entries(icuArguments(english))) {
    values[name] = kind === 'plural' || kind === 'number' ? count : 'Sam Rivera';
  }
  return values;
}

describe('id catalogue', () => {
  test('Format_WhenEveryEntryGivenSampleValues_ShouldReturnTheTranslation', () => {
    for (const [key, text] of entries) {
      const key0 = key.indexOf('_') < 0 ? key : key.slice(0, key.indexOf('_'));
      const out = translate(key, sampleValues(key, 5));
      expect(out, key).not.toBe('');
      if (text !== key0) expect(out, key).not.toBe(key0);
    }
    expect(entries.length).toBeGreaterThan(300);
  });

  test('Format_WhenEntryHasPlaceholders_ShouldLeaveNoBraceOrHash', () => {
    for (const [key] of entries) {
      for (const count of [0, 1, 2, 5, 21, 1000000]) {
        const out = translate(key, sampleValues(key, count));
        expect(out, `${key} (${count})`).not.toMatch(/[{}#]/);
      }
    }
  });

  test('Plural_WhenEntryIsPlural_ShouldUseTheLanguagesCategories', () => {
    const categories = new Intl.PluralRules('id').resolvedOptions().pluralCategories;
    expect(categories).toEqual(['other']);
    const plurals = entries.filter(([, text]) => /, plural,/.test(text));
    expect(plurals.length).toBeGreaterThan(10);
    for (const [key, text] of plurals) {
      expect(text, key).toMatch(/other \{/);
      expect(text, key).not.toMatch(/\bone \{/);
    }
    const one = translate('{count, plural, other {# open}}', { count: 1 });
    const many = translate('{count, plural, other {# open}}', { count: 5 });
    expect(one.replace('1', 'N')).toBe(many.replace('5', 'N'));
  });

  test('Translate_WhenEntryHasNamePlaceholder_ShouldKeepIt', () => {
    for (const [key, text] of entries) {
      for (const [name, kind] of Object.entries(icuArguments(key))) {
        expect(text, key).toContain(kind === 'tag' ? `<${name}>` : `{${name}`);
      }
      if (key.includes('SlideWorks')) expect(text, key).toContain('SlideWorks');
      const out = translate(key, sampleValues(key, 2));
      if (key.includes('{presenter}')) expect(out, key).toContain('Sam Rivera');
    }
    expect(translate('Sent to {presenter} as', { presenter: 'Sam Rivera' })).toContain(
      'Sam Rivera',
    );
  });
});
