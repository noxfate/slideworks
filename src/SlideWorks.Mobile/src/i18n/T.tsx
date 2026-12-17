import type { ComponentProps, ReactElement } from 'react';
import { Trans } from 'react-i18next';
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
  return (
    <Trans
      i18nKey={text}
      t={t as unknown as ComponentProps<typeof Trans>['t']}
      values={values}
      components={components}
    />
  );
}
