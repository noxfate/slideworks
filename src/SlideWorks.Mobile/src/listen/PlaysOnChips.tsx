import type { PlaysOn } from '@slideworks/core/liveSpeech/listenChoices';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useT } from '../i18n/useT';
import { useTheme } from '../theme';
import { Chip, SectionLabel } from '../ui';
import { EarpieceExplainer } from './EarpieceExplainer';
import { playsOnTestIds } from './playsOnTestIds';
import { listenTestIds } from './testIds';
import { useAppListen } from './useAppListen';

const same = (a: PlaysOn, b: PlaysOn) =>
  a.kind === b.kind && (a.kind !== 'headphones' || (b.kind === 'headphones' && a.id === b.id));

// Where the voice plays (D32): Automatic, each headphone the controller lists by name (Android: all connected; iOS: the
// current route's), Loudspeaker, Earpiece, and on iOS Other device… for the system route picker.
export function PlaysOnChips() {
  const { colors, space, type } = useTheme();
  const t = useT();
  const { playsOn, outputs, playsOnRefused, choose, showRoutePicker } = useAppListen();
  const ios = Platform.OS === 'ios';
  const options: { key: string; label: string; value: PlaysOn }[] = [
    { key: 'automatic', label: t('Automatic'), value: { kind: 'automatic' } },
    ...outputs
      .filter((output) => output.kind === 'headphones')
      .map((output) => ({
        key: `headphones-${output.id}`,
        label: output.name,
        value: { kind: 'headphones', id: output.id, name: output.name } as const,
      })),
    { key: 'loudspeaker', label: t('Loudspeaker'), value: { kind: 'loudspeaker' } },
    { key: 'earpiece', label: t('Earpiece'), value: { kind: 'earpiece' } },
  ];
  const hint =
    playsOn.kind === 'automatic'
      ? t("Automatic: headphones when they're in, and a pause when they come out.")
      : playsOn.kind === 'earpiece'
        ? t(
            'The earpiece: hold the phone to your ear, like a call. Quiet enough for a crowded room.',
          )
        : null;

  return (
    <View testID={listenTestIds.playsOnChips} style={{ gap: space.sm }}>
      <SectionLabel>{t('Plays on')}</SectionLabel>
      <View style={[styles.chips, { gap: space.xs }]}>
        {options.map((option) => (
          <Chip
            key={option.key}
            testID={playsOnTestIds.chip(option.key)}
            label={option.label}
            on={same(playsOn, option.value)}
            onPress={() => void choose({ playsOn: option.value })}
          />
        ))}
        {ios && (
          <Chip
            testID={playsOnTestIds.otherDevice}
            label={t('Other device…')}
            on={false}
            onPress={() => showRoutePicker()}
          />
        )}
      </View>
      {hint !== null && (
        <Text testID={playsOnTestIds.hint} style={[type.small, { color: colors.muted }]}>
          {hint}
        </Text>
      )}
      {ios && (
        <Text style={[type.small, { color: colors.muted }]}>
          {t('Pick Bluetooth or AirPlay headphones in the iOS list.')}
        </Text>
      )}
      {ios && playsOnRefused === 'unavailable' && (
        <Text testID={playsOnTestIds.refused} style={[type.small, { color: colors.offline }]}>
          {t("iOS can't switch to that device from here. Use Other device….")}
        </Text>
      )}
      <EarpieceExplainer />
    </View>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap' } });
