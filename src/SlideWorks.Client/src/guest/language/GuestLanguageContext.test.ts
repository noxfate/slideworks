import { describe, expect, test } from 'vitest';
import { languagePath } from './GuestLanguageContext';

describe('languagePath', () => {
  test('languagePath_WhenCodeGiven_ShouldBeALowerCaseSegment', () => {
    expect(languagePath('th')).toBe('/th');
    expect(languagePath('yue')).toBe('/yue');
  });

  test('languagePath_WhenZhHant_ShouldBeZhHant', () => {
    expect(languagePath('zh-Hant')).toBe('/zh-hant');
  });

  test('languagePath_WhenNoLanguage_ShouldBeEmpty', () => {
    expect(languagePath(null)).toBe('');
    expect(languagePath(undefined)).toBe('');
  });
});
