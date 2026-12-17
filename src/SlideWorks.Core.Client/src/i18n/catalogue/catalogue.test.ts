import { describe, expect, test } from 'vitest';
import { buildResources, theCatalogue } from './index';
import { languageFiles, sourceFiles } from './files';
import { createI18n } from '../i18n';

describe('buildResources', () => {
  test('buildResources_WhenEnglish_ShouldResolveKeyToItself', () => {
    const resources = buildResources([{ keys: { 'Hello {name}': 'note' } }], {});
    expect(resources.en['Hello {name}']).toBe('Hello {name}');
  });

  test('buildResources_WhenFixtureEntry_ShouldResolveInLanguage', () => {
    const resources = buildResources([{ keys: { Send: 'note' } }], { de: { Send: 'Senden' } });
    expect(createI18n('de', resources).t('Send')).toBe('Senden');
  });

  test('buildResources_WhenYue_ShouldReadZhHant', () => {
    const resources = buildResources([{ keys: { Send: 'note' } }], { 'zh-Hant': { Send: '傳送' } });
    expect(resources.yue).toEqual(resources['zh-Hant']);
  });

  test('buildResources_WhenCommonKey_ShouldResolve', () => {
    expect(theCatalogue.en['Try again']).toBe('Try again');
    expect(createI18n('en').t('Reconnecting…')).toBe('Reconnecting…');
  });
});

describe('files', () => {
  test('files_WhenListed_ShouldBeTheFourteenFiles', () => {
    expect(Object.keys(languageFiles).sort()).toEqual(
      [
        'de',
        'es',
        'fr',
        'id',
        'it',
        'ja',
        'ko',
        'ms',
        'nl',
        'pt',
        'th',
        'vi',
        'zh-Hans',
        'zh-Hant',
      ].sort(),
    );
    const source = new Set(sourceFiles.flatMap((file) => Object.keys(file.keys)));
    for (const [code, entries] of Object.entries(languageFiles)) {
      expect(Array.isArray(entries), code).toBe(false);
      for (const [key, value] of Object.entries(entries)) {
        expect(source.has(key), `${code}: ${key}`).toBe(true);
        expect(value, `${code}: ${key}`).toBeTypeOf('string');
      }
    }
  });
});
