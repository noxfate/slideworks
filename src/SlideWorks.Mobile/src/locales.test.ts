import { existsSync, readFileSync } from 'node:fs';
import { UI_LANGUAGES } from '@slideworks/core/i18n';
import { describe, expect, it } from 'vitest';

type Json = Record<string, unknown>;

function readJson(path: string): Json {
  return JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')) as Json;
}

const expo = readJson('app.json').expo as Json;
const infoPlist = (expo.ios as Json).infoPlist as Record<string, unknown>;
const locales = expo.locales as Record<string, string>;
const PERMISSION_KEYS = ['NSCameraUsageDescription', 'NSMicrophoneUsageDescription'];
const nonEnglish = UI_LANGUAGES.filter((language) => language !== 'en');

function pluginOptions(name: string): Json {
  const plugin = (expo.plugins as unknown[]).find(
    (entry) => Array.isArray(entry) && entry[0] === name,
  ) as [string, Json];
  return plugin[1];
}

describe('expo locales', () => {
  it('appJson_WhenRead_ShouldMapEveryUiLanguageButEnglishToALocaleFile', () => {
    for (const language of nonEnglish) {
      expect(Object.keys(locales)).toContain(language);
    }
    expect(Object.keys(locales)).not.toContain('en');
    for (const path of Object.values(locales)) {
      expect(existsSync(new URL(`../${path}`, import.meta.url))).toBe(true);
    }
  });

  it('localeFiles_WhenRead_ShouldHaveBothPermissionTextsUnderIosOnly', () => {
    for (const path of Object.values(locales)) {
      const file = readJson(path);
      expect(Object.keys(file)).toEqual(['ios']);
      const ios = file.ios as Record<string, string>;
      expect(Object.keys(ios).sort()).toEqual(PERMISSION_KEYS);
      for (const key of PERMISSION_KEYS) expect(ios[key].trim()).not.toBe('');
    }
  });

  it('localeFiles_WhenRead_ShouldNotBeTheEnglishText', () => {
    for (const path of Object.values(locales)) {
      const ios = readJson(path).ios as Record<string, string>;
      for (const key of PERMISSION_KEYS) expect(ios[key]).not.toBe(infoPlist[key]);
    }
  });

  it('localeFiles_WhenRead_ShouldKeepTheAppName', () => {
    for (const path of Object.values(locales)) {
      const ios = readJson(path).ios as Record<string, string>;
      for (const key of PERMISSION_KEYS) expect(ios[key]).toContain('SlideWorks');
    }
  });

  it('appJson_WhenRead_ShouldDeclareCFBundleLocalizationsForEveryUiLanguage', () => {
    const declared = infoPlist.CFBundleLocalizations as string[];
    for (const language of UI_LANGUAGES) expect(declared).toContain(language);
  });

  it('appJson_WhenRead_ShouldReadCantoneseAsTraditionalChinese', () => {
    expect(locales['yue-Hant']).toBe(locales['zh-Hant']);
    expect(infoPlist.CFBundleLocalizations).toContain('yue-Hant');
  });

  it('appJson_WhenRead_ShouldKeepTheEnglishPromptsInSyncWithThePlugins', () => {
    expect(infoPlist.NSMicrophoneUsageDescription).toBe(
      pluginOptions('expo-audio').microphonePermission,
    );
    expect(infoPlist.NSCameraUsageDescription).toBe(pluginOptions('expo-camera').cameraPermission);
  });
});
