import { pickPhoneLanguage, uiLanguageOf, type UiLanguage } from '@slideworks/core/i18n/i18n';
import { useLocales } from 'expo-localization';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { I18nProvider } from './I18nProvider';

// The app follows the phone (D10): the first phone language that is one of the 16, else English. `language` is the
// catalogue code (yue kept, for the page's URL); `ui` is the language the app's own text is in (yue reads zh-Hant, D13).
export type AppLanguage = { language: string; ui: UiLanguage };

const ENGLISH: AppLanguage = { language: 'en', ui: 'en' };
const AppLanguageContext = createContext<AppLanguage>(ENGLISH);

export function useAppLanguage(): AppLanguage {
  return useContext(AppLanguageContext);
}

// useLocales re-renders when the phone's language changes, so the whole app switches with it.
export function AppLanguageProvider({ children }: { children: ReactNode }) {
  const tags = useLocales().map((locale) => locale.languageTag);
  const language = pickPhoneLanguage(tags);
  const value = useMemo(() => ({ language, ui: uiLanguageOf(language) }), [language]);
  return (
    <AppLanguageContext.Provider value={value}>
      <I18nProvider language={value.ui}>{children}</I18nProvider>
    </AppLanguageContext.Provider>
  );
}
