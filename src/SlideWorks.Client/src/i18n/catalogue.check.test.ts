// The catalogue check (C3): CI fails when the code and the catalogue disagree. Each rule is a function over an
// in-memory catalogue (or a repo root, for the extractor), so a fixture can break it. A rule returns its failures as
// messages that name the file, the key and the fix command; an empty list passes.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { icuArguments } from '@slideworks/core/i18n';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type * as ExtractorModule from '../../../SlideWorks.Core.Client/scripts/i18n-extract.ts';

type Catalogue = ExtractorModule.Catalogue;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const extractorFile = path.join(repoRoot, 'src/SlideWorks.Core.Client/scripts/i18n-extract.ts');
// The extractor is a script Node runs with its types stripped, so it is loaded at run time rather than imported.
const extractor = (await import(pathToFileURL(extractorFile).href)) as typeof ExtractorModule;
const { CATALOGUE_DIR, extract, loadCatalogue } = extractor;

// The ICU parser is a dependency of @slideworks/core only: resolve it from there.
const requireFromCore = createRequire(
  path.join(repoRoot, 'src/SlideWorks.Core.Client/package.json'),
);
const icu = (await import(
  pathToFileURL(requireFromCore.resolve('@formatjs/icu-messageformat-parser')).href
)) as {
  TYPE: { plural: number; select: number; tag: number };
  parse: (message: string) => IcuElement[];
};

// The part of the parser's element shape this check reads (its types are not resolvable from this package).
type IcuElement = {
  type: number;
  value?: string;
  pluralType?: 'cardinal' | 'ordinal';
  options?: Record<string, { value: IcuElement[] }>;
  children?: IcuElement[];
};

const FIX = 'pnpm --dir src/SlideWorks.Client run i18n:extract';
const sourceFile = (area: string) => `${CATALOGUE_DIR}/source/${area}.json`;
const languageFile = (language: string) => `${CATALOGUE_DIR}/${language}.json`;

// The English a key stands for: a context key reads `English_context`, and the extractor refuses `_` in English.
const englishOf = (key: string) => key.split('_')[0];

function sourceKeys(sources: Catalogue['sources']): Set<string> {
  return new Set(Object.values(sources).flatMap((source) => Object.keys(source.keys)));
}

// (1) The extractor would change a file: the code and the catalogue disagree.
export function checkExtraction(root: string): string[] {
  let written: Map<string, string>;
  try {
    written = extract(root);
  } catch (error) {
    return [`${(error as Error).message}`];
  }
  const failures: string[] = [];
  for (const [file, contents] of written) {
    if (fs.readFileSync(path.join(root, file), 'utf8') !== contents)
      failures.push(`${file} is out of date with the code. Run: ${FIX}`);
  }
  return failures;
}

// (2) Every key has a note for the translator.
export function checkNotes(sources: Catalogue['sources']): string[] {
  const failures: string[] = [];
  for (const [area, source] of Object.entries(sources)) {
    for (const [key, note] of Object.entries(source.keys)) {
      if (note.trim() === '')
        failures.push(
          `${sourceFile(area)}: "${key}" has an empty note. Write where it shows and how much room it has, then run: ${FIX}`,
        );
    }
  }
  return failures;
}

// (5) Two areas must not list the same glob: each file belongs to one area.
export function checkGlobs(sources: Catalogue['sources']): string[] {
  const owners = new Map<string, string[]>();
  for (const [area, source] of Object.entries(sources)) {
    for (const glob of source.globs) owners.set(glob, [...(owners.get(glob) ?? []), area]);
  }
  return [...owners]
    .filter(([, areas]) => areas.length > 1)
    .map(
      ([glob, areas]) =>
        `${areas.map(sourceFile).join(' and ')} both list "${glob}". Keep it in one area, then run: ${FIX}`,
    );
}

type Option = { name: string; plural: 'cardinal' | 'ordinal' | null; select: boolean };

// The plural and select option names a message uses, in the order found.
function optionsOf(message: string): Option[] & { selectNames: Map<string, string[]> } {
  const found: Option[] = [];
  const selectNames = new Map<string, string[]>();
  const walk = (elements: readonly IcuElement[]) => {
    for (const element of elements) {
      if (element.type === icu.TYPE.plural || element.type === icu.TYPE.select) {
        const isSelect = element.type === icu.TYPE.select;
        const plural = isSelect ? null : (element.pluralType ?? 'cardinal');
        for (const [name, option] of Object.entries(element.options ?? {})) {
          found.push({ name, plural, select: isSelect });
          walk(option.value);
        }
        if (isSelect) selectNames.set(element.value ?? '', Object.keys(element.options ?? {}));
      } else if (element.type === icu.TYPE.tag) {
        walk(element.children ?? []);
      }
    }
  };
  walk(icu.parse(message));
  return Object.assign(found, { selectNames });
}

function pluralCategories(language: string, type: 'cardinal' | 'ordinal'): string[] {
  return new Intl.PluralRules(language, { type }).resolvedOptions().pluralCategories;
}

// (3) A non-empty language file has every key and no key the code no longer uses. A `{}` file passes (A5).
export function checkLanguageKeys(catalogue: Catalogue): string[] {
  const keys = sourceKeys(catalogue.sources);
  const failures: string[] = [];
  for (const [language, entries] of Object.entries(catalogue.languages)) {
    const have = Object.keys(entries);
    if (have.length === 0) continue;
    for (const key of keys)
      if (!(key in entries))
        failures.push(
          `${languageFile(language)} has no translation for "${key}". Translate it, then run: ${FIX}`,
        );
    for (const key of have)
      if (!keys.has(key))
        failures.push(
          `${languageFile(language)} holds "${key}", which no source lists. Run: ${FIX}`,
        );
  }
  return failures;
}

// (4) A translation takes the same ICU arguments (names and kinds) as its English, and its plural and select options
// are the target language's (CLDR); a plural or select without `other` does not parse.
export function checkIcu(catalogue: Catalogue): string[] {
  const failures: string[] = [];
  for (const [language, entries] of Object.entries(catalogue.languages)) {
    for (const [key, translation] of Object.entries(entries)) {
      const where = `${languageFile(language)}: "${key}"`;
      let wanted: Record<string, string>;
      let got: Record<string, string>;
      let options: ReturnType<typeof optionsOf>;
      let english: ReturnType<typeof optionsOf>;
      try {
        wanted = icuArguments(englishOf(key));
        english = optionsOf(englishOf(key));
      } catch {
        continue; // the English itself does not parse: the extractor and the runtime report that, not this rule
      }
      try {
        got = icuArguments(translation);
        options = optionsOf(translation);
      } catch (error) {
        failures.push(
          `${where} is not a valid ICU message (${(error as Error).message}). Fix the translation, then run: ${FIX}`,
        );
        continue;
      }
      const describe = (args: Record<string, string>) =>
        Object.entries(args)
          .map(([name, kind]) => `${name}:${kind}`)
          .sort()
          .join(', ');
      if (describe(wanted) !== describe(got)) {
        failures.push(
          `${where} takes {${describe(got)}} but its English takes {${describe(wanted)}}. Keep the argument names and kinds, then run: ${FIX}`,
        );
        continue;
      }
      // The ICU parser itself refuses a plural or select without "other", so that failure is the parse error above.
      const allowed = {
        cardinal: new Set(pluralCategories(language, 'cardinal')),
        ordinal: new Set(pluralCategories(language, 'ordinal')),
      };
      for (const option of options.filter((o) => o.plural !== null)) {
        const categories = allowed[option.plural!];
        if (!option.name.startsWith('=') && !categories.has(option.name))
          failures.push(
            `${where} uses the plural category "${option.name}", which ${language} does not have (${[...categories].join(', ')}). Use its categories, then run: ${FIX}`,
          );
      }
      for (const [name, translated] of options.selectNames) {
        const original = english.selectNames.get(name) ?? [];
        for (const option of translated)
          if (option !== 'other' && !original.includes(option))
            failures.push(
              `${where} has the select case "${option}" for {${name}}, which its English does not. Use the English's cases, then run: ${FIX}`,
            );
      }
    }
  }
  return failures;
}

export function check(root: string): string[] {
  const catalogue = loadCatalogue(root);
  return [
    ...checkExtraction(root),
    ...checkNotes(catalogue.sources),
    ...checkLanguageKeys(catalogue),
    ...checkIcu(catalogue),
    ...checkGlobs(catalogue.sources),
  ];
}

function area(globs: string[], keys: Record<string, string> = {}): Catalogue['sources'][string] {
  return { lint: false, globs, keys };
}

function catalogueOf(
  keys: Record<string, string>,
  languages: Record<string, Record<string, string>>,
): Catalogue {
  return { sources: { shell: area(['app/*.ts'], keys) }, languages };
}

describe('catalogue check', () => {
  let root = '';

  function put(file: string, contents: string): void {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), contents);
  }

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'catalogue-check-'));
    put(sourceFile('common'), JSON.stringify(area([]), null, 2) + '\n');
    for (const language of extractor.LANGUAGE_FILES) put(languageFile(language), '{}\n');
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('check_WhenRealCatalogue_ShouldPass', () => {
    expect(check(repoRoot)).toEqual([]);
  });

  test('check_WhenExtractionWouldChangeAFile_ShouldFail', () => {
    put(sourceFile('shell'), JSON.stringify(area(['app/*.ts']), null, 2) + '\n');
    put('app/Send.ts', "export const send = t('Send');\n");

    const failures = checkExtraction(root);

    expect(failures).toEqual([expect.stringContaining(`${sourceFile('shell')} is out of date`)]);
    expect(failures[0]).toContain(FIX);
  });

  test('check_WhenNoteEmpty_ShouldFail', () => {
    const failures = checkNotes(catalogueOf({ Send: ' ' }, {}).sources);

    expect(failures).toEqual([expect.stringContaining('"Send" has an empty note')]);
    expect(failures[0]).toContain(sourceFile('shell'));
  });

  test('check_WhenLanguageFileEmpty_ShouldPass', () => {
    expect(checkLanguageKeys(catalogueOf({ Send: 'Button' }, { de: {} }))).toEqual([]);
  });

  test('check_WhenNonEmptyFileMissesAKey_ShouldFail', () => {
    const failures = checkLanguageKeys(
      catalogueOf({ Send: 'Button', Close: 'Button' }, { de: { Send: 'Senden' } }),
    );

    expect(failures).toEqual([expect.stringContaining('no translation for "Close"')]);
    expect(failures[0]).toContain(languageFile('de'));
  });

  test('check_WhenKeyHasNoSource_ShouldFail', () => {
    const failures = checkLanguageKeys(
      catalogueOf({ Send: 'Button' }, { de: { Send: 'Senden', Old: 'Alt' } }),
    );

    expect(failures).toEqual([expect.stringContaining('holds "Old", which no source lists')]);
  });

  test('check_WhenIcuArgumentRenamed_ShouldFail', () => {
    const failures = checkIcu(catalogueOf({}, { de: { 'Hello {name}': 'Hallo {vorname}' } }));

    expect(failures).toEqual([expect.stringContaining('takes {vorname:argument}')]);
  });

  test('check_WhenNumberArgumentMadePlain_ShouldFail', () => {
    const failures = checkIcu(
      catalogueOf({}, { de: { '{count, number} seats': '{count} Plätze' } }),
    );

    expect(failures).toEqual([expect.stringContaining('count:argument')]);
  });

  test('check_WhenJaHasOnlyOther_ShouldPass', () => {
    const english = '{count, plural, one {# question} other {# questions}}';

    expect(
      checkIcu(catalogueOf({}, { ja: { [english]: '{count, plural, other {#件の質問}}' } })),
    ).toEqual([]);
  });

  test('check_WhenPluralLacksOther_ShouldFail', () => {
    const english = '{count, plural, one {# question} other {# questions}}';

    const failures = checkIcu(
      catalogueOf({}, { de: { [english]: '{count, plural, one {# Frage}}' } }),
    );

    expect(failures).toEqual([expect.stringContaining('not a valid ICU message')]);
  });

  test('check_WhenPluralUsesACategoryTheLanguageLacks_ShouldFail', () => {
    const english = '{count, plural, one {# question} other {# questions}}';

    const failures = checkIcu(
      catalogueOf({}, { ja: { [english]: '{count, plural, one {#件} other {#件}}' } }),
    );

    expect(failures).toEqual([
      expect.stringContaining('plural category "one", which ja does not have'),
    ]);
  });

  test('check_WhenIcuFailsInAnyWay_ShouldNameTheFixCommand', () => {
    const english = '{count, plural, one {# question} other {# questions}}';
    const failures = [
      ...checkIcu(catalogueOf({}, { de: { 'Hello {name}': 'Hallo {vorname}' } })),
      ...checkIcu(catalogueOf({}, { de: { [english]: '{count, plural, one {# Frage}}' } })),
      ...checkIcu(catalogueOf({}, { ja: { [english]: '{count, plural, one {#件} other {#件}}' } })),
      ...checkIcu(
        catalogueOf(
          {},
          { de: { '{kind, select, a {A} other {B}}': '{kind, select, z {A} other {B}}' } },
        ),
      ),
    ];

    expect(failures).toHaveLength(4);
    for (const failure of failures) expect(failure).toContain(FIX);
  });

  test('check_WhenTwoAreasShareAGlob_ShouldFail', () => {
    const failures = checkGlobs({ one: area(['app/*.ts']), two: area(['app/*.ts', 'lib/*.ts']) });

    expect(failures).toEqual([expect.stringContaining('both list "app/*.ts"')]);
    expect(failures[0]).toContain(sourceFile('one'));
    expect(failures[0]).toContain(sourceFile('two'));
  });
});
