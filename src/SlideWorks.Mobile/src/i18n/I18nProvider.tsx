import { createI18n, type I18n, type UiLanguage } from '@slideworks/core/i18n';
import { useMemo, type ComponentProps, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';

// pnpm installs i18next twice (once per TypeScript peer), so core's i18n type and react-i18next's are two declarations of
// the same package: the instance is handed over as the provider's own type.
export type ProviderI18n = ComponentProps<typeof I18nextProvider>['i18n'];

// One instance per UI language, made once and kept: a re-render in the same language never rebuilds it.
const instances = new Map<UiLanguage, I18n>();

export function instanceFor(language: UiLanguage): I18n {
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
  return <I18nextProvider i18n={instance as unknown as ProviderI18n}>{children}</I18nextProvider>;
}
