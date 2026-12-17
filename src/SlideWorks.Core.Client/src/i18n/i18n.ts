import { parse, TYPE } from '@formatjs/icu-messageformat-parser';
import type { MessageFormatElement } from '@formatjs/icu-messageformat-parser';
import { createInstance } from 'i18next';
import type { i18n, TFunction } from 'i18next';
import ICU from 'i18next-icu';
import languagesJson from '../../../contracts/languages.json' with { type: 'json' };
import { theCatalogue } from './catalogue/index';
import type { Catalogue } from './catalogue/index';

// The 16 catalogue codes, in languages.json's order (C1). Every one is a language a guest can read the app in.
export const CATALOGUE_LANGUAGES: readonly string[] = languagesJson.languages.map(
  (language) => language.code,
);

// The 15 languages that have their own app text: en plus 14. yue reads zh-Hant (D13), so it is not one of them.
export const UI_LANGUAGES = [
  'en', 'es', 'pt', 'fr', 'it', 'de', 'nl', 'id', 'ms', 'vi', 'th', 'ja', 'ko', 'zh-Hans', 'zh-Hant',
] as const; // prettier-ignore
export type UiLanguage = (typeof UI_LANGUAGES)[number];

// A catalogue code -> the language its app text is in: yue is zh-Hant, anything outside the 16 is en.
export function uiLanguageOf(code: string): UiLanguage {
  if (code === 'yue') return 'zh-Hant';
  return (UI_LANGUAGES as readonly string[]).includes(code) ? (code as UiLanguage) : 'en';
}

const PSEUDO = 'x-pseudo';

// i18next-icu looks up the bare key only. A context (t('Open', { context: 'poll state' }), key 'Open_poll state') is tried
// first here, and the bare key, then English, follow when the language has no entry for it.
class IcuWithContext extends ICU {
  addLookupKeys(
    finalKeys: string[],
    key: string,
    _code: string,
    _ns: string,
    options: { context?: unknown },
  ): string[] {
    if (typeof options?.context === 'string' && options.context !== '')
      finalKeys.push(`${key}_${options.context}`);
    return finalKeys;
  }
}

function create(language: string, resources: Catalogue): i18n {
  const instance = createInstance();
  instance.use(new IcuWithContext({ parseLngForICU: (lng) => (lng === PSEUDO ? 'en' : lng) }));
  // initAsync false with inline resources makes init synchronous: the instance can translate when this returns.
  void instance.init({
    lng: language,
    fallbackLng: 'en',
    resources: Object.fromEntries(Object.entries(resources).map(([lng, app]) => [lng, { app }])),
    ns: 'app',
    defaultNS: 'app',
    keySeparator: false,
    nsSeparator: false,
    returnEmptyString: false,
    load: 'currentOnly',
    cleanCode: false,
    lowerCaseLng: false,
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}

// The i18n instance for one UI language (C1). A host calls it once, before its first render. A key a language lacks shows
// its English, which is the key itself.
export function createI18n(language: UiLanguage, catalogue: Catalogue = theCatalogue): i18n {
  return create(language, catalogue);
}

// The same over pseudo text (D15): every literal word accented and padded, placeholders and tags kept. Dev only.
export function createPseudoI18n(catalogue: Catalogue = theCatalogue): i18n {
  const english = catalogue.en ?? {};
  const pseudoText = Object.fromEntries(Object.keys(english).map((key) => [key, pseudo(key)]));
  return create(PSEUDO, { ...catalogue, [PSEUDO]: pseudoText });
}

const english = createI18n('en');
// A synchronous English `t` for code that stays English (D14): the presenter's own screens.
export const englishT: TFunction = english.t;

const MATCH_CHINESE_TRADITIONAL_REGIONS = new Set(['tw', 'hk', 'mo']);

function matchCatalogue(tag: string): string | null {
  const parts = tag.toLowerCase().split('-');
  const find = (code: string) =>
    CATALOGUE_LANGUAGES.find((candidate) => candidate.toLowerCase() === code.toLowerCase()) ?? null;
  const exact = find(parts.join('-'));
  if (exact) return exact;
  if (parts[0] === 'zh') {
    const traditional =
      parts.includes('hant') || parts.some((part) => MATCH_CHINESE_TRADITIONAL_REGIONS.has(part));
    return find(traditional ? 'zh-Hant' : 'zh-Hans');
  }
  return find(parts[0]);
}

// The first of the phone's language tags that is one of the 16, as a catalogue code (yue kept), else en (D10). Matched as
// the guest's start language is: the exact code, then Chinese by script or region, then the base language (pt-BR is pt).
export function pickPhoneLanguage(phoneTags: readonly string[]): string {
  for (const tag of phoneTags) {
    const code = matchCatalogue(tag);
    if (code) return code;
  }
  return 'en';
}

// The path segment for a language (C10): '/th', '/zh-hant', and '' for none.
export function languageSegment(code: string | null): string {
  return code === null ? '' : `/${code.toLowerCase()}`;
}

// The catalogue code a path segment stands for, case-insensitively, or null when it isn't one of the 16.
export function languageFromSegment(segment: string): string | null {
  const lower = segment.toLowerCase();
  return CATALOGUE_LANGUAGES.find((code) => code.toLowerCase() === lower) ?? null;
}

// A language's name written in another language, with its first letter upper case. Intl.DisplayNames names it; when that
// is missing, throws or only echoes the code, languages.json's own name for it stands in.
export function languageName(code: string, inLanguage: string): string {
  const own = languagesJson.languages.find((language) => language.code === code)?.name ?? code;
  try {
    const name = new Intl.DisplayNames([inLanguage], { type: 'language' }).of(code);
    if (name === undefined || name.toLowerCase() === code.toLowerCase()) return own;
    return name.charAt(0).toLocaleUpperCase(inLanguage) + name.slice(1);
  } catch {
    return own;
  }
}

// How old a question is, worded by Intl (D22): 0 → "now", under an hour in minutes, then whole hours. Same cut-offs as the
// server's QuestionAge.
export function relativeMinutes(minutes: number, inLanguage: string): string {
  const format = new Intl.RelativeTimeFormat(inLanguage, { numeric: 'auto', style: 'short' });
  if (minutes < 1) return format.format(0, 'second');
  if (minutes < 60) return format.format(-minutes, 'minute');
  return format.format(-Math.floor(minutes / 60), 'hour');
}

const ACCENTS: Record<string, string> = {
  a: 'á', b: 'ƀ', c: 'ç', d: 'ð', e: 'é', f: 'ƒ', g: 'ĝ', h: 'ĥ', i: 'í', j: 'ĵ', k: 'ķ', l: 'ļ', m: 'ɱ',
  n: 'ñ', o: 'ó', p: 'þ', q: 'ǫ', r: 'ŕ', s: 'š', t: 'ţ', u: 'ú', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
  A: 'Á', B: 'Ɓ', C: 'Ç', D: 'Ð', E: 'É', F: 'Ƒ', G: 'Ĝ', H: 'Ĥ', I: 'Í', J: 'Ĵ', K: 'Ķ', L: 'Ļ', M: 'Ṁ',
  N: 'Ñ', O: 'Ó', P: 'Þ', Q: 'Ǫ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Ú', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
}; // prettier-ignore

function literalSpans(elements: readonly MessageFormatElement[], spans: [number, number][]): void {
  for (const element of elements) {
    if (element.type === TYPE.literal)
      spans.push([element.location!.start.offset, element.location!.end.offset]);
    else if (element.type === TYPE.tag) literalSpans(element.children, spans);
    else if (element.type === TYPE.plural || element.type === TYPE.select) {
      for (const option of Object.values(element.options)) literalSpans(option.value, spans);
    }
  }
}

// Accented, 40% longer English (D15). Only the literal text of the ICU message changes: placeholders, plural and select
// keywords, # and tags stay as written, so the message still formats.
export function pseudo(text: string): string {
  const spans: [number, number][] = [];
  literalSpans(parse(text, { captureLocation: true }), spans);
  let out = text;
  for (const [start, end] of spans.sort((a, b) => b[0] - a[0])) {
    const accented = [...out.slice(start, end)].map((letter) => ACCENTS[letter] ?? letter).join('');
    out = out.slice(0, start) + accented + out.slice(end);
  }
  return out + ' ' + '~'.repeat(Math.ceil(text.length * 0.4));
}

export type IcuArgumentKind =
  'argument' | 'number' | 'date' | 'time' | 'select' | 'plural' | 'selectordinal' | 'tag';

// The arguments a message takes, name -> kind, for the catalogue check (a translation must take the same ones).
// {name} is 'argument'; <b>…</b> is a 'tag' named b;.
export function icuArguments(message: string): Record<string, IcuArgumentKind> {
  const found: Record<string, IcuArgumentKind> = {};
  const walk = (elements: readonly MessageFormatElement[]): void => {
    for (const element of elements) {
      switch (element.type) {
        case TYPE.argument:
          found[element.value] = 'argument';
          break;
        case TYPE.number:
          found[element.value] = 'number';
          break;
        case TYPE.date:
          found[element.value] = 'date';
          break;
        case TYPE.time:
          found[element.value] = 'time';
          break;
        case TYPE.select:
        case TYPE.plural:
          found[element.value] =
            element.type === TYPE.select
              ? 'select'
              : element.pluralType === 'ordinal'
                ? 'selectordinal'
                : 'plural';
          for (const option of Object.values(element.options)) walk(option.value);
          break;
        case TYPE.tag:
          found[element.value] = 'tag';
          walk(element.children);
          break;
      }
    }
  };
  walk(parse(message));
  return found;
}

export type { i18n as I18n, TFunction } from 'i18next';
