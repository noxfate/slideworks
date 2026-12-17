import { englishT, type TFunction } from '@slideworks/core/i18n';
import { useContext } from 'react';
import { I18nContext } from 'react-i18next';

// The app's `t` in the language the provider above shows; with no provider, core's English `t`.
export function useT(): TFunction {
  const instance = useContext(I18nContext)?.i18n;
  // react-i18next's instance type is a second declaration of i18next's (two copies installed): same function.
  return instance ? (instance.t as unknown as TFunction) : englishT;
}
