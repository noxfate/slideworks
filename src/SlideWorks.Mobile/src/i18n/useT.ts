import { englishT, type TFunction } from '@slideworks/core/i18n/i18n';
import { useContext } from 'react';
import { I18nContext } from './I18nProvider';

// The app's `t` in the language the provider above shows; with no provider, core's English `t`.
export function useT(): TFunction {
  const instance = useContext(I18nContext);
  return instance ? instance.t : englishT;
}
