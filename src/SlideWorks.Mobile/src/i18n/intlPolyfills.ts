// Hermes ships without most of Intl (plural rules, relative times, language names). Each polyfill below patches only what
// is missing, so on an engine that has the API it does nothing. The order matters: locale and canonical locales first,
// then the formatters that build on them, each followed by its locale data for the 15 UI languages plus yue.
import '@formatjs/intl-getcanonicallocales/polyfill.js';
import '@formatjs/intl-locale/polyfill.js';
import '@formatjs/intl-pluralrules/polyfill.js';
// The plural data has zh and yue only, no zh-Hans or zh-Hant (the polyfill would not match zh-Hant to zh): zh's rules are
// registered under both tags after the imports below.
import '@formatjs/intl-pluralrules/locale-data/en';
import '@formatjs/intl-pluralrules/locale-data/es';
import '@formatjs/intl-pluralrules/locale-data/pt';
import '@formatjs/intl-pluralrules/locale-data/fr';
import '@formatjs/intl-pluralrules/locale-data/it';
import '@formatjs/intl-pluralrules/locale-data/de';
import '@formatjs/intl-pluralrules/locale-data/nl';
import '@formatjs/intl-pluralrules/locale-data/id';
import '@formatjs/intl-pluralrules/locale-data/ms';
import '@formatjs/intl-pluralrules/locale-data/vi';
import '@formatjs/intl-pluralrules/locale-data/th';
import '@formatjs/intl-pluralrules/locale-data/ja';
import '@formatjs/intl-pluralrules/locale-data/ko';
import '@formatjs/intl-pluralrules/locale-data/zh';
import '@formatjs/intl-pluralrules/locale-data/yue';
import '@formatjs/intl-numberformat/polyfill.js';
import '@formatjs/intl-numberformat/locale-data/en';
import '@formatjs/intl-numberformat/locale-data/es';
import '@formatjs/intl-numberformat/locale-data/pt';
import '@formatjs/intl-numberformat/locale-data/fr';
import '@formatjs/intl-numberformat/locale-data/it';
import '@formatjs/intl-numberformat/locale-data/de';
import '@formatjs/intl-numberformat/locale-data/nl';
import '@formatjs/intl-numberformat/locale-data/id';
import '@formatjs/intl-numberformat/locale-data/ms';
import '@formatjs/intl-numberformat/locale-data/vi';
import '@formatjs/intl-numberformat/locale-data/th';
import '@formatjs/intl-numberformat/locale-data/ja';
import '@formatjs/intl-numberformat/locale-data/ko';
import '@formatjs/intl-numberformat/locale-data/zh-Hans';
import '@formatjs/intl-numberformat/locale-data/zh-Hant';
import '@formatjs/intl-numberformat/locale-data/yue';
import '@formatjs/intl-relativetimeformat/polyfill.js';
import '@formatjs/intl-relativetimeformat/locale-data/en';
import '@formatjs/intl-relativetimeformat/locale-data/es';
import '@formatjs/intl-relativetimeformat/locale-data/pt';
import '@formatjs/intl-relativetimeformat/locale-data/fr';
import '@formatjs/intl-relativetimeformat/locale-data/it';
import '@formatjs/intl-relativetimeformat/locale-data/de';
import '@formatjs/intl-relativetimeformat/locale-data/nl';
import '@formatjs/intl-relativetimeformat/locale-data/id';
import '@formatjs/intl-relativetimeformat/locale-data/ms';
import '@formatjs/intl-relativetimeformat/locale-data/vi';
import '@formatjs/intl-relativetimeformat/locale-data/th';
import '@formatjs/intl-relativetimeformat/locale-data/ja';
import '@formatjs/intl-relativetimeformat/locale-data/ko';
import '@formatjs/intl-relativetimeformat/locale-data/zh-Hans';
import '@formatjs/intl-relativetimeformat/locale-data/zh-Hant';
import '@formatjs/intl-relativetimeformat/locale-data/yue';
import '@formatjs/intl-displaynames/polyfill.js';
import '@formatjs/intl-displaynames/locale-data/en';
import '@formatjs/intl-displaynames/locale-data/es';
import '@formatjs/intl-displaynames/locale-data/pt';
import '@formatjs/intl-displaynames/locale-data/fr';
import '@formatjs/intl-displaynames/locale-data/it';
import '@formatjs/intl-displaynames/locale-data/de';
import '@formatjs/intl-displaynames/locale-data/nl';
import '@formatjs/intl-displaynames/locale-data/id';
import '@formatjs/intl-displaynames/locale-data/ms';
import '@formatjs/intl-displaynames/locale-data/vi';
import '@formatjs/intl-displaynames/locale-data/th';
import '@formatjs/intl-displaynames/locale-data/ja';
import '@formatjs/intl-displaynames/locale-data/ko';
import '@formatjs/intl-displaynames/locale-data/zh-Hans';
import '@formatjs/intl-displaynames/locale-data/zh-Hant';
import '@formatjs/intl-displaynames/locale-data/yue';

type PolyfilledPluralRules = {
  polyfilled?: boolean;
  localeData: Record<string, unknown>;
  __addLocaleData(...data: { locale: string; data: unknown }[]): void;
};

// Only the polyfill has these statics: an engine with its own PluralRules already knows both scripts.
const pluralRules = Intl.PluralRules as unknown as PolyfilledPluralRules;
if (pluralRules.polyfilled) {
  for (const locale of ['zh-Hans', 'zh-Hant'])
    pluralRules.__addLocaleData({ locale, data: pluralRules.localeData.zh });
}
