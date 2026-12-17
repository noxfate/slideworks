import type { I18n } from '@slideworks/core/i18n/i18n';
import { createI18n, type UiLanguage } from '@slideworks/core/i18n/i18n';
import { createContext, useMemo, type ReactNode } from 'react';

// The i18n instance of the language the app shows, or null where no provider sits above (useT then answers in English).
export const I18nContext = createContext<I18n | null>(null);

// One instance per UI language, made once and kept: a re-render in the same language never rebuilds it.
const instances = new Map<UiLanguage, I18n>();

function instanceFor(language: UiLanguage): I18n {
  let instance = instances.get(language);
  if (!instance) {
    instance = createI18n(language);
    instances.set(language, instance);
  }
  return instance;
}

export function I18nProvider({
  language,
  children,
}: {
  language: UiLanguage;
  children: ReactNode;
}) {
  const instance = useMemo(() => instanceFor(language), [language]);
  return <I18nContext.Provider value={instance}>{children}</I18nContext.Provider>;
}
