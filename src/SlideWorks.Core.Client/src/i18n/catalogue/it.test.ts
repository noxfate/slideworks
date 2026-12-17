import { parse, TYPE } from '@formatjs/icu-messageformat-parser';
import type { MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { describe, expect, test } from 'vitest';
import { createI18n } from '../i18n';
import { languageFiles } from './files';

const LANGUAGE = 'it';
const NAME = 'Sam Rivera';
const COUNTS = [0, 1, 2, 5, 21, 1000000];

type Values = Record<string, string | number>;

// A context key ('Open_poll state') is the English base plus the context after the first underscore.
function lookup(key: string): { base: string; context?: string } {
  const at = key.indexOf('_');
  return at < 0 ? { base: key } : { base: key.slice(0, at), context: key.slice(at + 1) };
}

function collect(elements: MessageFormatElement[], into: Map<string, 'text' | 'number'>): void {
  for (const element of elements) {
    if (element.type === TYPE.argument) into.set(element.value, into.get(element.value) ?? 'text');
    if (element.type === TYPE.number) into.set(element.value, 'number');
    if (element.type === TYPE.plural) {
      into.set(element.value, 'number');
      for (const option of Object.values(element.options)) collect(option.value, into);
    }
    if (element.type === TYPE.select)
      for (const option of Object.values(element.options)) collect(option.value, into);
    if (element.type === TYPE.tag) collect(element.children, into);
  }
}

function argumentsOf(message: string): Map<string, 'text' | 'number'> {
  const found = new Map<string, 'text' | 'number'>();
  collect(parse(message), found);
  return found;
}

function pluralsOf(elements: MessageFormatElement[]): string[][] {
  const found: string[][] = [];
  for (const element of elements) {
    if (element.type === TYPE.plural) {
      found.push(Object.keys(element.options));
      for (const option of Object.values(element.options)) found.push(...pluralsOf(option.value));
    }
    if (element.type === TYPE.select)
      for (const option of Object.values(element.options)) found.push(...pluralsOf(option.value));
    if (element.type === TYPE.tag) found.push(...pluralsOf(element.children));
  }
  return found;
}

function valuesFor(message: string, count: number): Values {
  const values: Values = {};
  for (const [name, kind] of argumentsOf(message)) values[name] = kind === 'number' ? count : NAME;
  return values;
}

const entries = Object.entries(languageFiles[LANGUAGE]);
const translated = createI18n(LANGUAGE);
const english = createI18n('en');

function format(i18n: ReturnType<typeof createI18n>, key: string, values: Values): string {
  const { base, context } = lookup(key);
  return i18n.t(base, { ...values, ...(context ? { context } : {}) }) as string;
}

describe('it catalogue', () => {
  test('Format_WhenEveryEntryGivenSampleValues_ShouldReturnTheTranslation', () => {
    expect(entries.length).toBeGreaterThan(300);
    for (const [key, text] of entries) {
      const differs = COUNTS.map((count) => {
        const values = valuesFor(key, count);
        const shown = format(translated, key, values);
        expect(shown, key).toBeTypeOf('string');
        expect(shown, key).not.toBe('');
        return shown !== format(english, key, values);
      });
      // A plural can read the same as English for one number ('1 question'), never for all of them.
      if (text !== lookup(key).base) expect(differs, key).toContain(true);
    }
  });

  test('Format_WhenEntryHasPlaceholders_ShouldLeaveNoBraceOrHash', () => {
    for (const [key] of entries) {
      for (const count of COUNTS) {
        const shown = format(translated, key, valuesFor(key, count));
        expect(shown, key).not.toMatch(/[{}#]/);
      }
    }
  });

  test('Plural_WhenEntryIsPlural_ShouldUseTheLanguagesCategories', () => {
    const categories = new Intl.PluralRules(LANGUAGE).resolvedOptions().pluralCategories;
    let plurals = 0;
    for (const [key, text] of entries) {
      for (const options of pluralsOf(parse(text))) {
        plurals += 1;
        expect(options, key).toContain('other');
        for (const option of options) {
          if (!option.startsWith('=')) expect(categories, key).toContain(option);
        }
      }
    }
    expect(plurals).toBeGreaterThan(10);
  });

  test('Translate_WhenEntryHasNamePlaceholder_ShouldKeepIt', () => {
    let named = 0;
    for (const [key, text] of entries) {
      for (const [name, kind] of argumentsOf(key)) {
        if (kind !== 'text') continue;
        named += 1;
        expect(argumentsOf(text).get(name), key).toBe('text');
        expect(format(translated, key, valuesFor(key, 2)), key).toContain(NAME);
      }
    }
    expect(named).toBeGreaterThan(100);
  });
});
