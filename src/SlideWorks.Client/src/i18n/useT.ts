import { useContext } from 'react';
import { I18nContext, useTranslation } from 'react-i18next';
import { englishT } from '@slideworks/core/i18n/i18n';
import { instanceFor } from './I18nProvider';

// The `t` of the nearest I18nProvider (C1). With no provider (Vitest, the presenter's pages) it is English, which is the
// key itself (D14, D16).
export function useT() {
  const provided = useContext(I18nContext)?.i18n;
  const { t } = useTranslation('app', { i18n: provided ?? instanceFor('en') });
  return provided ? t : englishT;
}
