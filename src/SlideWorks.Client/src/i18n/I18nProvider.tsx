import type { i18n } from 'i18next';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createI18n, createPseudoI18n, type UiLanguage } from '@slideworks/core/i18n/i18n';

const instances = new Map<string, i18n>();

// One i18n instance per UI language for the whole page (never one per component): the first reader builds it.
export function instanceFor(language: UiLanguage | 'x-pseudo'): i18n {
  let instance = instances.get(language);
  if (!instance) {
    instance = language === 'x-pseudo' ? createPseudoI18n() : createI18n(language);
    instances.set(language, instance);
  }
  return instance;
}

type Props = { children: ReactNode } & (
  { ui: UiLanguage; pseudo?: never } | { pseudo: true; ui?: never }
);

// Gives its subtree the app text in one UI language (C1), or the dev pseudo-language.
export function I18nProvider({ ui, pseudo, children }: Props) {
  return (
    <I18nextProvider i18n={instanceFor(pseudo ? 'x-pseudo' : ui!)}>{children}</I18nextProvider>
  );
}
