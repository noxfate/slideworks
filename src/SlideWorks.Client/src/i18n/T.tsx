import type { ReactElement } from 'react';
import { useContext } from 'react';
import { I18nContext, Trans } from 'react-i18next';
import { instanceFor } from './I18nProvider';
import { useT } from './useT';

type Props = {
  text: string;
  values?: Record<string, unknown>;
  components?: Record<string, ReactElement>;
};

// A sentence with markup inside it (rule 3): `<T text="Sent to <b>{presenter}</b> as" values={{ presenter }}
// components={{ b: <strong /> }} />`. The sentence is the key and is never split.
export function T({ text, values, components }: Props) {
  const t = useT();
  // Trans needs an instance even when given t: the nearest one, else English (the key itself).
  const i18n = useContext(I18nContext)?.i18n ?? instanceFor('en');
  return (
    <Trans
      i18nKey={text}
      i18n={i18n}
      t={t}
      values={values}
      components={components}
      defaults={text}
    />
  );
}
