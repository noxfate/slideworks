import type { ReactNode } from 'react';
import { uiLanguageOf } from '@slideworks/core/i18n/i18n';
import { I18nProvider } from './I18nProvider';

// A subtree in one fixed language, whatever the reader's own (D23): the big screen reads the speaker's language, the
// phone's mirrored slide the deck's primary. null is English.
export function ScreenLanguage({
  language,
  children,
}: {
  language: string | null;
  children: ReactNode;
}) {
  return <I18nProvider ui={uiLanguageOf(language ?? 'en')}>{children}</I18nProvider>;
}
