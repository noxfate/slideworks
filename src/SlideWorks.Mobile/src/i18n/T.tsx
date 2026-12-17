import type { ComponentProps, ReactElement } from 'react';
import { useContext } from 'react';
import { I18nContext, Trans } from 'react-i18next';
import { instanceFor, type ProviderI18n } from './I18nProvider';
import { useT } from './useT';

// A sentence with markup inside it: <T text="Sent to <b>{presenter}</b> as" values={{ presenter }} components={{ b: <Text style={strong} /> }} />.
// The sentence goes through `t` whole and each named tag becomes the element given for it. It renders inside the
// caller's <Text>.
export type TProps = {
  text: string;
  values?: Record<string, unknown>;
  components?: Record<string, ReactElement>;
};

export function T({ text, values, components }: TProps) {
  const t = useT();
  // Trans needs an i18n instance even when given `t`: with no provider mounted, it is the English one.
  const i18n = useContext(I18nContext)?.i18n ?? (instanceFor('en') as unknown as ProviderI18n);
  return (
    <Trans
      i18n={i18n}
      i18nKey={text}
      t={t as unknown as ComponentProps<typeof Trans>['t']}
      values={values}
      components={components}
    />
  );
}
