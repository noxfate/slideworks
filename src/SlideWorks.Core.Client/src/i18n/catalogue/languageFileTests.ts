// Test support for the 14 language files: each <lang>.test.ts is one call to describeLanguageFile. Not exported from
// the package entry. The checks read the ICU of the English key to decide each placeholder's value by its kind.
import { parse, TYPE } from '@formatjs/icu-messageformat-parser';
import type { MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { describe, expect, test } from 'vitest';
import { createI18n, type UiLanguage } from '../i18n';
import { languageFiles, sourceFiles } from './files';

const NAME = 'Sam Rivera';
const COUNTS = [0, 1, 2, 5, 21, 1000000];

type Values = Record<string, string | number>;
type Kind = { kind: 'text' } | { kind: 'number' } | { kind: 'select'; options: string[] };
interface Plural {
  type: 'cardinal' | 'ordinal';
  options: string[];
}

// zh-Hans / zh-Hant are script tags; Intl wants a region-bearing locale to be safe.
const INTL_LOCALE: Record<string, string> = { 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW' };

// A context key ('Open_poll state') is the English base plus the context after the first underscore.
function lookup(key: string): { base: string; context?: string } {
  const at = key.indexOf('_');
  return at < 0 ? { base: key } : { base: key.slice(0, at), context: key.slice(at + 1) };
}

function walk(
  elements: readonly MessageFormatElement[],
  kinds: Map<string, Kind>,
  plurals: Plural[],
): void {
  for (const element of elements) {
    switch (element.type) {
      case TYPE.argument:
        if (!kinds.has(element.value)) kinds.set(element.value, { kind: 'text' });
        break;
      case TYPE.number:
      case TYPE.date:
      case TYPE.time:
        kinds.set(element.value, { kind: 'number' });
        break;
      case TYPE.plural:
        kinds.set(element.value, { kind: 'number' });
        plurals.push({
          type: element.pluralType === 'ordinal' ? 'ordinal' : 'cardinal',
          options: Object.keys(element.options),
        });
        for (const option of Object.values(element.options)) walk(option.value, kinds, plurals);
        break;
      case TYPE.select:
        kinds.set(element.value, { kind: 'select', options: Object.keys(element.options) });
        for (const option of Object.values(element.options)) walk(option.value, kinds, plurals);
        break;
      case TYPE.tag:
        walk(element.children, kinds, plurals);
        break;
    }
  }
}

function analyse(message: string): { kinds: Map<string, Kind>; plurals: Plural[] } {
  const kinds = new Map<string, Kind>();
  const plurals: Plural[] = [];
  walk(parse(message), kinds, plurals);
  return { kinds, plurals };
}

// Numbers for plural/selectordinal/number, an option name for select, a person's name for a plain argument.
function valuesFor(key: string, count: number, round: number): Values {
  const values: Values = {};
  for (const [name, found] of analyse(key).kinds) {
    if (found.kind === 'number') values[name] = count;
    else if (found.kind === 'select') values[name] = found.options[round % found.options.length];
    else values[name] = NAME;
  }
  return values;
}

function format(i18n: ReturnType<typeof createI18n>, key: string, values: Values): string {
  const { base, context } = lookup(key);
  return i18n.t(base, { ...values, ...(context ? { context } : {}) }) as string;
}

const sourceKeys = new Set(sourceFiles.flatMap((source) => Object.keys(source.keys)));

export function describeLanguageFile(code: string): void {
  const file = languageFiles[code] as Record<string, unknown>;
  const entries = Object.entries(file) as [string, string][];
  const locale = INTL_LOCALE[code] ?? code;
  const translated = createI18n(code as UiLanguage);
  const english = createI18n('en');

  describe(`${code} catalogue`, () => {
    test('File_WhenRead_ShouldBeAStringMapOverTheSourceKeys', () => {
      for (const [key, value] of entries) {
        expect(sourceKeys.has(key), `not a source key: ${key}`).toBe(true);
        expect(value, key).toBeTypeOf('string');
      }
      const missing = [...sourceKeys].filter((key) => !(key in file));
      expect(missing).toEqual([]);
    });

    test('Format_WhenEveryEntryGivenSampleValues_ShouldReturnTheTranslation', () => {
      for (const [key, text] of entries) {
        const differs = COUNTS.map((count, round) => {
          const values = valuesFor(key, count, round);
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
        for (const [round, count] of COUNTS.entries()) {
          const shown = format(translated, key, valuesFor(key, count, round)).replace(
            /<\/?[a-z0-9]+>/g,
            '',
          );
          expect(shown, key).not.toMatch(/[{}#]/);
        }
      }
    });

    test('Plural_WhenEntryIsPlural_ShouldHaveExactlyTheLanguagesCategories', () => {
      let plurals = 0;
      const wrong: string[] = [];
      for (const [key, text] of entries) {
        const found = analyse(text).plurals;
        // The same number of plurals as the English key: none dropped, none invented.
        expect(found.length, key).toBe(analyse(key).plurals.length);
        for (const plural of found) {
          plurals += 1;
          const categories = new Intl.PluralRules(locale, {
            type: plural.type,
          }).resolvedOptions().pluralCategories;
          const used = plural.options.filter((option) => !option.startsWith('='));
          if ([...used].sort().join() !== [...categories].sort().join())
            wrong.push(`${key} has ${used.join('/')}, wants ${categories.join('/')}`);
        }
      }
      expect(wrong).toEqual([]);
      expect(plurals).toBeGreaterThan(10);
    });

    test('Translate_WhenEntryHasNamePlaceholder_ShouldKeepIt', () => {
      let named = 0;
      for (const [key, text] of entries) {
        const own = analyse(text).kinds;
        for (const [name, found] of analyse(key).kinds) {
          if (found.kind !== 'text') continue;
          named += 1;
          expect(own.get(name)?.kind, key).toBe('text');
          expect(format(translated, key, valuesFor(key, 2, 0)), key).toContain(NAME);
        }
      }
      expect(named).toBeGreaterThan(100);
    });
  });
}
