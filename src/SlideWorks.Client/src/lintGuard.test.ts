// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';

// One ESLint for every case. Its first lint loads the config, the TypeScript
// parser and the plugins, which takes seconds on a loaded host, so beforeAll
// pays for that once and each case gets a generous timeout of its own.
const TIMEOUT_MS = 30_000;
let eslint: ESLint;

async function lint(lines: string[]) {
  const [result] = await eslint.lintText(lines.join('\n') + '\n', {
    filePath: 'src/Snippet.tsx',
  });
  return result.messages;
}

// The guard rail in eslint.config.js: slot text is plain text, so every way of
// injecting HTML fails the lint.
describe('lint guard', { timeout: TIMEOUT_MS }, () => {
  beforeAll(async () => {
    eslint = new ESLint();
    await lint(['export const warm = 1;']);
  }, TIMEOUT_MS);

  it.each([
    [
      'the JSX attribute',
      ['export const A = (t: string) => <p dangerouslySetInnerHTML={{ __html: t }} />;'],
    ],
    [
      'a spread props object',
      [
        'export function A(t: string) {',
        '  const props = { dangerouslySetInnerHTML: { __html: t } };',
        '  return <p {...props} />;',
        '}',
      ],
    ],
    [
      'React.createElement',
      [
        "import { createElement } from 'react';",
        "export const A = (t: string) => createElement('p', { 'dangerouslySetInnerHTML': { __html: t } });",
      ],
    ],
    [
      'an innerHTML assignment',
      ['export function A(el: HTMLElement, t: string) {', '  el.innerHTML = t;', '}'],
    ],
    [
      'an outerHTML assignment',
      ['export function A(el: HTMLElement, t: string) {', '  el.outerHTML = t;', '}'],
    ],
    [
      'insertAdjacentHTML',
      [
        'export function A(el: HTMLElement, t: string) {',
        "  el.insertAdjacentHTML('beforeend', t);",
        '}',
      ],
    ],
  ])('rejects %s', async (_form, lines) => {
    const messages = await lint(lines);
    expect(messages.map((message) => message.ruleId)).toContain('no-restricted-syntax');
  });

  it('accepts slot text as a plain text node', async () => {
    const messages = await lint([
      'export function Safe({ text }: { text: string }) {',
      '  return <p>{text}</p>;',
      '}',
    ]);
    expect(messages).toEqual([]);
  });

  // No Date in the SPA (.claude/skills/no-browser-datetime/): any use of the
  // Date identifier fails the lint.
  it.each([
    ['new Date()', ['export const a = new Date();']],
    ['Date() called as a function', ['export const a = Date();']],
    ['Date.now()', ['export const a = Date.now();']],
    ['Date.parse()', ["export const a = Date.parse('2026-01-01');"]],
    ['globalThis.Date', ['export const a = new globalThis.Date();']],
    ['window.Date', ['export const a = new window.Date();']],
    ['an alias of Date', ['const D = Date;', 'export const a = new D();']],
    ['a Date type', ['export function a(d: Date) {', '  return d;', '}']],
  ])('rejects %s', async (_form, lines) => {
    const messages = await lint(lines);
    expect(messages.map((message) => message.ruleId)).toContain('no-restricted-syntax');
  });

  it('accepts performance.now() and Intl.DateTimeFormat', async () => {
    const messages = await lint([
      'export const t = performance.now();',
      'export const f = new Intl.DateTimeFormat();',
      'export type F = Intl.DateTimeFormat;',
    ]);
    expect(messages).toEqual([]);
  });
});

// The i18n rules (eslint/i18n-rules.js, C3). The rules file is plain ESM JavaScript with no types, so it is loaded at
// run time. Every area is lint: false today, so these cases turn the rules on for the snippet themselves.
type I18nRules = {
  i18nConfigs: (
    packageDir: string,
    sourceDir?: string,
  ) => { files: string[]; ignores?: string[] }[];
};
const rulesUrl = pathToFileURL(path.resolve(import.meta.dirname, '../eslint/i18n-rules.js')).href;

describe('i18n lint', { timeout: TIMEOUT_MS }, () => {
  let rules: I18nRules;
  let both: ESLint;

  async function ruleIds(lines: string[]) {
    const [result] = await both.lintText(lines.join('\n') + '\n', { filePath: 'src/Snippet.tsx' });
    return result.messages.map((message) => message.ruleId);
  }

  beforeAll(async () => {
    rules = (await import(/* @vite-ignore */ rulesUrl)) as I18nRules;
    both = new ESLint({
      overrideConfig: [
        {
          // t-literal is on for every file by the real config; no-bare-text is off until an area flips lint.
          files: ['**/*.tsx'],
          rules: { 'slideworks/no-bare-text': 'error' },
        },
      ],
    });
    await ruleIds(['export const warm = 1;']);
  }, TIMEOUT_MS);

  it.each([
    ['an identifier', ['export const A = (key: string) => t(key);']],
    ['a conditional', ["export const A = (a: boolean) => t(a ? 'x' : 'y');"]],
    ['a template with an expression', ['export const A = (n: number) => t(`Hi ${n}`);']],
    ['a spread argument', ['export const A = (args: [string]) => t(...args);']],
    ['a text that is not a literal', ['export const A = (x: string) => <T text={x} />;']],
    [
      'a context that is not a literal',
      ["export const A = (c: string) => t('Open', { context: c });"],
    ],
  ])('tLiteral_WhenKeyNotALiteral_ShouldReport: %s', async (_form, lines) => {
    expect(await ruleIds(lines)).toContain('slideworks/t-literal');
  });

  it('tLiteral_WhenKeyIsALiteral_ShouldAccept', async () => {
    expect(
      await ruleIds([
        "export const A = () => t('Send');",
        "export const B = () => t('Open', { context: 'poll state' });",
        "export const C = () => <T text={'Sent to <b>{p}</b>'} values={{ p: 'x' }} />;",
      ]),
    ).toEqual([]);
  });

  it.each([
    ['JSXText', ['export const A = () => <p>Send</p>;']],
    ['aria-label', ['export const A = () => <b aria-label="Close" />;']],
    ['a template label', ['export const A = (v: string) => <b label={`Get ${v} voice`} />;']],
    ['a conditional child', ["export const A = (ios: boolean) => <p>{ios ? 'A' : 'B'}</p>;"]],
    ['a logical child', ["export const A = (ok: boolean) => <p>{ok && 'Saved'}</p>;"]],
    ['a concatenated child', ["export const A = (n: string) => <p>{'Hello ' + n}</p>;"]],
    ['a concatenated label', ["export const A = (n: string) => <b aria-label={'Delete ' + n} />;"]],
    [
      'aria-hidden with an unknown value',
      ['export const A = (h: boolean) => <i aria-hidden={h}>S</i>;'],
    ],
    ['aria-hidden={0}', ['export const A = () => <i aria-hidden={0}>S</i>;']],
    ['a template child', ['export const A = () => <p>{`Hi`}</p>;']],
  ])('noBareText_WhenEnglishShown_ShouldReport: %s', async (_form, lines) => {
    expect(await ruleIds(lines)).toContain('slideworks/no-bare-text');
  });

  it('noBareText_WhenTranslatedOrSymbol_ShouldAccept', async () => {
    expect(
      await ruleIds([
        "export const A = () => <p>{t('Send')}</p>;",
        'export const B = () => <p>×</p>;',
        'export const C = () => <p>12 / 40</p>;',
        "export const D = () => <b aria-label={t('Close')} />;",
      ]),
    ).toEqual([]);
  });

  it('noBareText_WhenStringOnlyCompared_ShouldAccept', async () => {
    expect(
      await ruleIds([
        "export const A = (state: string) => <p>{state === 'answered' && <b />}</p>;",
        "export const B = (kind: string) => <p>{kind !== 'poll' ? null : <b />}</p>;",
      ]),
    ).toEqual([]);
  });

  it('noBareText_WhenAriaHiddenOrBrand_ShouldAccept', async () => {
    expect(
      await ruleIds([
        'export const A = () => <span aria-hidden="true">S</span>;',
        'export const B = () => <span aria-hidden>S</span>;',
        'export const C = () => <b>SlideWorks</b>;',
        'export const D = () => <i aria-hidden={true}>S</i>;',
      ]),
    ).toEqual([]);
    expect(await ruleIds(['export const D = () => <b>SlideWorks app</b>;'])).toContain(
      'slideworks/no-bare-text',
    );
    expect(await ruleIds(['export const E = () => <span aria-hidden="false">S</span>;'])).toContain(
      'slideworks/no-bare-text',
    );
  });

  it('i18nConfigs_WhenAreaLintOn_ShouldCoverOnlyItsNonTestGlobs', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-configs-'));
    const area = (lint: boolean, globs: string[]) => JSON.stringify({ lint, globs, keys: {} });
    fs.writeFileSync(
      path.join(dir, 'on.json'),
      area(true, [
        'src/SlideWorks.Client/src/guest/*.{ts,tsx}',
        'src/SlideWorks.Mobile/src/x/*.ts',
      ]),
    );
    fs.writeFileSync(
      path.join(dir, 'off.json'),
      area(false, ['src/SlideWorks.Client/src/off/*.ts']),
    );

    const packageDir = path.join(dir, 'src/SlideWorks.Client');
    fs.mkdirSync(packageDir, { recursive: true });
    const configs = rules.i18nConfigs(packageDir, dir);

    const bare = configs.find((config) => config.ignores !== undefined);
    expect(bare?.files).toEqual(['src/guest/*.{ts,tsx}']);
    expect(bare?.ignores).toEqual(['**/*.test.*', '**/*.spec.*', '**/test-support/**']);
    expect(configs.flatMap((config) => config.files)).not.toContain('src/off/*.ts');

    const linted = new ESLint({
      cwd: packageDir,
      overrideConfigFile: true,
      overrideConfig: [
        {
          files: ['**/*.tsx'],
          languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
        },
        ...(configs as never[]),
      ],
    });
    const lintedBy = async (filePath: string) => {
      const [result] = await linted.lintText('export const A = () => <p>Send</p>;\n', {
        filePath: path.join(packageDir, filePath),
        warnIgnored: false,
      });
      return result?.messages.map((message) => message.ruleId) ?? [];
    };
    expect(await lintedBy('src/guest/Page.tsx')).toContain('slideworks/no-bare-text');
    expect(await lintedBy('src/guest/Page.spec.tsx')).not.toContain('slideworks/no-bare-text');
    expect(await lintedBy('src/guest/test-support/x.tsx')).not.toContain('slideworks/no-bare-text');
    expect(await lintedBy('src/off/Page.tsx')).not.toContain('slideworks/no-bare-text');
  });
});
