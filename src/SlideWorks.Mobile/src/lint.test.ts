import { readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const appDir = decodeURIComponent(new URL('..', import.meta.url).pathname);
const fixture = readFileSync(new URL('../fixtures/importsTestSupport.ts', import.meta.url), 'utf8');

async function restrictedImportLines(filePath: string) {
  const [result] = await new ESLint({ cwd: appDir }).lintText(fixture, {
    filePath: `${appDir}${filePath}`,
  });
  return result.messages.filter((m) => m.ruleId === 'no-restricted-imports').map((m) => m.line);
}

describe('lint', () => {
  it('only tests import test-support', async () => {
    expect(await restrictedImportLines('src/screen.ts')).toEqual([1, 2]);
    expect(await restrictedImportLines('app/talks.tsx')).toEqual([1, 2]);
    expect(await restrictedImportLines('src/screen.test.ts')).toEqual([]);
    expect(await restrictedImportLines('src/screen.spec.tsx')).toEqual([]);
    expect(await restrictedImportLines('src/test-support/renderScreen.ts')).toEqual([]);
  });

  // Every area is lint: false today, so this turns no-bare-text on for the snippet itself. t-literal is on already.
  it('i18nRules_WhenNativeEnglishShown_ShouldReport', async () => {
    const eslint = new ESLint({
      cwd: appDir,
      overrideConfig: [{ files: ['src/**/*.tsx'], rules: { 'slideworks/no-bare-text': 'error' } }],
    });
    const snippet = [
      'export const A = (key: string) => t(key);',
      'export const B = () => <Pressable accessibilityLabel="Delete" />;',
      "export const C = (ios: boolean) => <Text>{ios ? 'A' : 'B'}</Text>;",
      '',
    ].join('\n');

    const [result] = await eslint.lintText(snippet, { filePath: `${appDir}src/Snippet.tsx` });

    expect(result.messages.map((m) => [m.ruleId, m.line])).toEqual([
      ['slideworks/t-literal', 1],
      ['slideworks/no-bare-text', 2],
      ['slideworks/no-bare-text', 3],
      ['slideworks/no-bare-text', 3],
    ]);
  });
});
