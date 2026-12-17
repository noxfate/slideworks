import { parse, TYPE } from '@formatjs/icu-messageformat-parser';
import type { MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { describe, expect, test } from 'vitest';
import { createI18n, icuArguments } from '../i18n';
import { languageFiles } from './files';

const LANGUAGE = 'ja';
const entries = Object.entries(languageFiles[LANGUAGE]);
const COUNTS = [0, 1, 2, 5, 21, 1000000];

// A key is the English; a context key ('Off_captions switch') looks up its base ('Off') with that context.
function lookup(key: string): { base: string; context?: string } {
  const at = key.indexOf('_');
  return at < 0 ? { base: key } : { base: key.slice(0, at), context: key.slice(at + 1) };
}

function sampleValues(key: string, count: number): Record<string, string | number> {
  const values: Record<string, string | number> = {};
  for (const [name, kind] of Object.entries(icuArguments(key))) {
    if (kind === 'plural' || kind === 'number') values[name] = count;
    else if (kind === 'argument') values[name] = 'Sam Rivera';
  }
  return values;
}

function translate(key: string, values: Record<string, string | number>): string {
  const { base, context } = lookup(key);
  return String(
    createI18n(LANGUAGE).t(base, context === undefined ? values : { ...values, context }),
  );
}

function pluralCategories(elements: readonly MessageFormatElement[]): string[][] {
  const found: string[][] = [];
  for (const element of elements) {
    if (element.type === TYPE.plural) {
      found.push(Object.keys(element.options));
      for (const option of Object.values(element.options))
        found.push(...pluralCategories(option.value));
    } else if (element.type === TYPE.select) {
      for (const option of Object.values(element.options))
        found.push(...pluralCategories(option.value));
    } else if (element.type === TYPE.tag) found.push(...pluralCategories(element.children));
  }
  return found;
}

describe('ja catalogue', () => {
  test('Format_WhenEveryEntryGivenSampleValues_ShouldReturnTheTranslation', () => {
    expect(entries.length).toBeGreaterThan(300);
    for (const [key, translation] of entries) {
      const text = translate(key, sampleValues(key, 2));
      expect(text, key).not.toBe('');
      if (translation !== lookup(key).base && !/[{<#]/.test(translation))
        expect(text, key).toBe(translation);
      else if (translation !== lookup(key).base) expect(text, key).not.toBe(lookup(key).base);
    }
  });

  test('Format_WhenEntryHasPlaceholders_ShouldLeaveNoBraceOrHash', () => {
    for (const [key] of entries) {
      for (const count of COUNTS) {
        const text = translate(key, sampleValues(key, count));
        expect(text, key).not.toMatch(/[{}#]/);
      }
    }
  });

  test('Plural_WhenEntryIsPlural_ShouldUseTheLanguagesCategories', () => {
    const categories = new Intl.PluralRules(LANGUAGE).resolvedOptions().pluralCategories;
    let plurals = 0;
    for (const [key, translation] of entries) {
      for (const used of pluralCategories(parse(translation))) {
        plurals += 1;
        expect(used.sort(), key).toEqual(expect.arrayContaining(['other']));
        for (const category of used) expect([...categories, 'other'], key).toContain(category);
      }
    }
    expect(plurals).toBeGreaterThan(10);
  });

  test('Translate_WhenEntryHasNamePlaceholder_ShouldKeepIt', () => {
    let named = 0;
    for (const [key] of entries) {
      if (icuArguments(key).presenter !== 'argument') continue;
      named += 1;
      const text = translate(key, { ...sampleValues(key, 2), presenter: 'Sam Rivera' });
      expect(text, key).toContain('Sam Rivera');
    }
    expect(named).toBeGreaterThan(10);
  });
});
