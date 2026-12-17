import { describe, expect, test, vi } from 'vitest';
import {
  CATALOGUE_LANGUAGES,
  UI_LANGUAGES,
  createI18n,
  createPseudoI18n,
  englishT,
  icuArguments,
  languageFromSegment,
  languageName,
  languageSegment,
  pickPhoneLanguage,
  pseudo,
  relativeMinutes,
  uiLanguageOf,
} from './i18n';
import { buildResources } from './catalogue/index';

const catalogue = buildResources([{ keys: { 'Sent to {presenter}': '', Open: '' } }], {
  fr: { Open_poll_state: 'x', 'Open_poll state': 'Ouvert' },
  ja: { '{count, plural, one {# question} other {# questions}}': '{count, plural, other {#票}}' },
});

describe('createI18n', () => {
  test('createI18n_WhenKeyMissingInLanguage_ShouldShowEnglish', () => {
    const t = createI18n('de', catalogue).t;
    expect(t('Sent to {presenter}', { presenter: 'Sam' })).toBe('Sent to Sam');
  });

  test('createI18n_WhenPlural_ShouldUseLanguageCategories', () => {
    const key = '{count, plural, one {# question} other {# questions}}';
    expect(createI18n('en', catalogue).t(key, { count: 1 })).toBe('1 question');
    expect(createI18n('en', catalogue).t(key, { count: 3 })).toBe('3 questions');
    expect(createI18n('ja', catalogue).t(key, { count: 3 })).toBe('3票');
  });

  test('createI18n_WhenTagsInMessage_ShouldKeepThem', () => {
    const t = createI18n('en', catalogue).t;
    expect(t('Sent to <b>{presenter}</b> as', { presenter: 'Sam' })).toBe('Sent to <b>Sam</b> as');
  });

  test('createI18n_WhenContextMissing_ShouldFallBackToBase', () => {
    expect(createI18n('en', catalogue).t('Open', { context: 'poll state' })).toBe('Open');
    expect(createI18n('fr', catalogue).t('Open', { context: 'poll state' })).toBe('Ouvert');
    expect(createI18n('fr', catalogue).t('Open', { context: 'other' })).toBe('Open');
  });

  test('createPseudoI18n_WhenTranslating_ShouldAccentLiteralTextOnly', () => {
    const text = createPseudoI18n(catalogue).t('Sent to {presenter}', { presenter: 'Sam' });
    expect(text.startsWith('Šéñţ ţó Sam')).toBe(true);
  });
});

describe('uiLanguageOf', () => {
  test('uiLanguageOf_WhenYueOrUnknown_ShouldMapToZhHantOrEn', () => {
    expect(uiLanguageOf('yue')).toBe('zh-Hant');
    expect(uiLanguageOf('th')).toBe('th');
    expect(uiLanguageOf('ar')).toBe('en');
    expect(uiLanguageOf('')).toBe('en');
  });
});

describe('englishT', () => {
  test('englishT_WhenCalled_ShouldReturnEnglishWithoutInit', () => {
    expect(englishT('Hello {name}', { name: 'Mira' })).toBe('Hello Mira');
  });
});

describe('pickPhoneLanguage', () => {
  test('pickPhoneLanguage_WhenTagsGiven_ShouldReturnFirstCatalogueCode', () => {
    expect(pickPhoneLanguage(['zh-TW'])).toBe('zh-Hant');
    expect(pickPhoneLanguage(['zh-HK'])).toBe('zh-Hant');
    expect(pickPhoneLanguage(['zh-CN'])).toBe('zh-Hans');
    expect(pickPhoneLanguage(['yue-HK'])).toBe('yue');
    expect(pickPhoneLanguage(['pt-BR'])).toBe('pt');
    expect(pickPhoneLanguage(['ar', 'de-AT'])).toBe('de');
    expect(pickPhoneLanguage(['ar'])).toBe('en');
    expect(pickPhoneLanguage([])).toBe('en');
  });
});

describe('languageName', () => {
  test('languageName_WhenDisplayNamesWorks_ShouldNameInLanguage', () => {
    expect(languageName('th', 'th')).toBe('ไทย');
    expect(languageName('ja', 'en')).toBe('Japanese');
  });

  test('languageName_WhenDisplayNamesMissing_ShouldUseLanguagesJson', () => {
    vi.stubGlobal('Intl', { ...Intl, DisplayNames: undefined });
    try {
      expect(languageName('ja', 'en')).toBe('日本語');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('relativeMinutes', () => {
  test('relativeMinutes_WhenPast_ShouldReadAsAgo', () => {
    expect(relativeMinutes(0, 'en')).toBe('now');
    expect(relativeMinutes(5, 'en')).toBe('5 min. ago');
    expect(relativeMinutes(120, 'en')).toBe('2 hr. ago');
    expect(relativeMinutes(0, 'ja')).toBe(
      new Intl.RelativeTimeFormat('ja', { numeric: 'auto', style: 'short' }).format(0, 'second'),
    );
  });
});

describe('pseudo', () => {
  test('pseudo_WhenText_ShouldKeepPlaceholdersAndGrow', () => {
    const message = 'Sent to <b>{x}</b>: {count, plural, one {# question} other {# questions}}';
    const out = pseudo(message);
    expect(out).toContain('{x}');
    expect(out).toContain('<b>');
    expect(out).toContain('</b>');
    expect(out).toContain('{count, plural, one {# ');
    expect(out).toContain('} other {# ');
    expect(out.length).toBeGreaterThanOrEqual(message.length * 1.4);
    expect(icuArguments(out)).toEqual(icuArguments(message));
  });
});

describe('language segments', () => {
  test('languageSegment_WhenRoundTripped_ShouldReturnCode', () => {
    for (const code of CATALOGUE_LANGUAGES) {
      expect(languageFromSegment(languageSegment(code).slice(1))).toBe(code);
    }
    expect(languageSegment('zh-Hant')).toBe('/zh-hant');
    expect(languageSegment(null)).toBe('');
    expect(languageFromSegment('en-us')).toBeNull();
    expect(languageFromSegment('ZH-HANT')).toBe('zh-Hant');
  });
});

describe('language lists', () => {
  test('UI_LANGUAGES_WhenRead_ShouldHave15WithoutYue', () => {
    expect(UI_LANGUAGES).toHaveLength(15);
    expect(UI_LANGUAGES).not.toContain('yue');
  });

  test('CATALOGUE_LANGUAGES_WhenRead_ShouldHave16', () => {
    expect(CATALOGUE_LANGUAGES).toHaveLength(16);
    expect(CATALOGUE_LANGUAGES).toContain('yue');
  });
});

describe('icuArguments', () => {
  test('icuArguments_WhenMessage_ShouldListNamesAndKinds', () => {
    expect(
      icuArguments(
        '{who} asked <b>{n, number}</b>: {count, plural, other {#}} {kind, select, a {x} other {y}}',
      ),
    ).toEqual({ who: 'argument', n: 'number', b: 'tag', count: 'plural', kind: 'select' });
  });
});
