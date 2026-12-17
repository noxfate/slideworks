import type { ReactElement } from 'react';
import { Trans } from 'react-i18next';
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
  return <Trans i18nKey={text} t={t} values={values} components={components} defaults={text} />;
}
