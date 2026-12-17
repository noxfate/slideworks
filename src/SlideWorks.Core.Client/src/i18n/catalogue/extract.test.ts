import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  CATALOGUE_DIR,
  LANGUAGE_FILES,
  ExtractError,
  extract,
  write,
} from '../../../scripts/i18n-extract.ts';

let root = '';

function put(file: string, contents: string): void {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), contents);
}

function area(globs: string[], keys: Record<string, string> = {}): string {
  return JSON.stringify({ lint: false, globs, keys }, null, 2) + '\n';
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-extract-'));
  put(`${CATALOGUE_DIR}/source/common.json`, area([], { Send: 'Send button' }));
  put(`${CATALOGUE_DIR}/source/shell.json`, area(['app/*.{ts,tsx}']));
  for (const language of LANGUAGE_FILES) put(`${CATALOGUE_DIR}/${language}.json`, '{}\n');
});

afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

function shellKeys(): Record<string, string> {
  return JSON.parse(extract(root).get(`${CATALOGUE_DIR}/source/shell.json`) ?? '{}').keys;
}

describe('extract', () => {
  test('extract_WhenThreeForms_ShouldFindEach', () => {
    put(
      'app/Screen.tsx',
      `const a = t('Hello {name}', { name });
       const b = t('Open', { context: 'poll state' });
       const c = <T text="Sent to <b>{presenter}</b> as" values={{ presenter }} />;
       const d = <T text={'A second sentence'} />;`,
    );
    expect(Object.keys(shellKeys())).toEqual([
      'A second sentence',
      'Hello {name}',
      'Open_poll state',
      'Sent to <b>{presenter}</b> as',
    ]);
  });

  test('extract_WhenSpecFile_ShouldSkipIt', () => {
    put('app/Screen.tsx', `t('Real');`);
    put('app/Screen.spec.tsx', `t('From a spec');`);
    put('app/Screen.test.ts', `t('From a test');`);
    put('app/test-support/helper.ts', `t('From a helper');`);
    expect(Object.keys(shellKeys())).toEqual(['Real']);
  });

  test('extract_WhenNonLiteralKey_ShouldError', () => {
    put('app/Bad.tsx', `const a = t(key);`);
    expect(() => extract(root)).toThrow(ExtractError);
    expect(() => extract(root)).toThrow(
      /app\/Bad\.tsx:1: the argument of t isn't a string literal/,
    );
    put('app/Bad.tsx', 'const a = t(`Hello ${name}`);');
    expect(() => extract(root)).toThrow(/has expressions/);
    put('app/Bad.tsx', `const a = t('Open', { context });`);
    expect(() => extract(root)).toThrow(/context isn't a string literal/);
    put('app/Bad.tsx', `const a = <T text={text} />;`);
    expect(() => extract(root)).toThrow(/text of <T> isn't a string literal/);
    put('app/Bad.tsx', `const a = t('snake_case words');`);
    expect(() => extract(root)).toThrow(/underscore and no context/);
  });

  test('extract_WhenCommonKeyUsed_ShouldNotCopyIntoArea', () => {
    put('app/Screen.tsx', `t('Send'); t('Other');`);
    expect(Object.keys(shellKeys())).toEqual(['Other']);
    const common = JSON.parse(extract(root).get(`${CATALOGUE_DIR}/source/common.json`) ?? '{}');
    expect(common.keys).toEqual({ Send: 'Send button' });
  });

  test('extract_WhenRunTwice_ShouldNotChange', () => {
    put('app/Screen.tsx', `t('Hello'); t('Zebra'); t('Apple');`);
    put(`${CATALOGUE_DIR}/de.json`, '{"Hello":"Hallo","Gone":"Weg"}\n');
    expect(write(root, extract(root)).length).toBeGreaterThan(0);
    expect(write(root, extract(root))).toEqual([]);
    expect(fs.readFileSync(path.join(root, `${CATALOGUE_DIR}/de.json`), 'utf8')).toBe(
      '{\n  "Hello": "Hallo"\n}\n',
    );
  });

  test('extract_WhenNoteWritten_ShouldKeepItForStillUsedKeys', () => {
    put('app/Screen.tsx', `t('Hello'); t('Dropped');`);
    write(root, extract(root));
    put(
      `${CATALOGUE_DIR}/source/shell.json`,
      area(['app/*.{ts,tsx}'], { Hello: 'Greeting', Dropped: 'x' }),
    );
    put('app/Screen.tsx', `t('Hello'); t('New');`);
    expect(shellKeys()).toEqual({ Hello: 'Greeting', New: '' });
  });
});
