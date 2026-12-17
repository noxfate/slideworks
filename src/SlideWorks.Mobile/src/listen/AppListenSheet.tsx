import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { pickVoice, voiceTargets } from '@slideworks/core/liveSpeech/voicePick';
import { useT } from '../i18n/useT';
import { useTheme } from '../theme';
import { Button, Card, Chip, SectionLabel, Sheet } from '../ui';
import type { NativeVoice } from '../../modules/live-speech/src/LiveSpeech.types';
import { BetterVoiceSheet } from './BetterVoiceSheet';
import { listenLanguageName } from './listenLanguageName';
import { listenSheetTestIds } from './listenSheetTestIds';
import { PlaysOnChips } from './PlaysOnChips';
import { listenTestIds } from './testIds';
import type { ZhHantChoice } from './types';
import { useAppListen } from './useAppListen';

const RATES = [0.8, 1, 1.25, 1.5] as const;
const ZH_HANT_VARIANTS: ZhHantChoice[] = ['zh-HK', 'zh-TW'];

const isEnhanced = (voice: NativeVoice) => voice.quality !== 'default';

// The voices that can read `language`: C4's rule, so the same-primary fallbacks (cmn-CN for Mandarin) count.
function voicesFor(voices: NativeVoice[], language: string, zhHant: ZhHantChoice | null) {
  const targets = voiceTargets(language, zhHant);
  return voices.filter((v) => pickVoice([{ lang: v.locale }], targets) !== null);
}

// One whole sentence per variant (C1): the voice and locale ride inside the translated text, never joined outside it.
function zhHantLabel(
  t: ReturnType<typeof useT>,
  variant: ZhHantChoice,
  voice: { name: string; locale: string } | null,
) {
  if (variant === 'zh-HK') {
    return voice
      ? t('{native} Cantonese ({voice} · {locale})', {
          native: '粵語',
          voice: voice.name,
          locale: voice.locale,
        })
      : t('{native} Cantonese', { native: '粵語' });
  }
  return voice
    ? t('{native} Mandarin ({voice} · {locale})', {
        native: '國語',
        voice: voice.name,
        locale: voice.locale,
      })
    : t('{native} Mandarin', { native: '國語' });
}

// The app's Listen sheet (D32, AC5, AC11): voices with Try, Compact or Enhanced with Get, speed, Plays on, Start. With
// no voice for the language it says so and keeps Start off. Plays on is T11b's PlaysOnChips.
export function AppListenSheet() {
  const listen = useAppListen();
  const { colors, space, radius, type } = useTheme();
  const t = useT();
  const [betterFor, setBetterFor] = useState<NativeVoice | null>(null);
  const language = listen.language ?? '';
  const isZhHant = language === 'zh-Hant';
  const name = listenLanguageName(language);
  const noVoice = listen.status === 'noVoice';
  const candidates = voicesFor(listen.voices, language, listen.zhHant);
  const startOff = noVoice || (isZhHant && listen.zhHant === null);

  const start = async () => {
    try {
      await listen.start();
    } catch {
      // start() rejecting is C9's way of setting error 'couldntStart', which the sheet shows.
      return;
    }
    listen.closeSheet();
  };

  return (
    <>
      <Sheet
        testID={listenTestIds.sheet}
        open={listen.sheetOpen}
        onClose={listen.closeSheet}
        title={t('Listen in {language}', { language: name })}
      >
        <Text style={[type.small, { color: colors.muted }]}>
          {t('Keeps playing with the screen locked.')}
        </Text>

        {noVoice ? (
          <NoVoice name={name} />
        ) : (
          <>
            {isZhHant && (
              <>
                <Text style={[type.small, { color: colors.muted }]}>
                  {t('Traditional Chinese can be read in two spoken languages.')}
                </Text>
                <SectionLabel>{t('Spoken as')}</SectionLabel>
                <View style={[styles.row, { gap: space.xs }]}>
                  {ZH_HANT_VARIANTS.map((variant) => {
                    const voice = pickVoice(
                      listen.voices.map((v) => ({ ...v, lang: v.locale })),
                      voiceTargets(language, variant),
                    );
                    const label = zhHantLabel(t, variant, voice);
                    return (
                      <Chip
                        key={variant}
                        testID={listenSheetTestIds.zhHant(variant)}
                        label={label}
                        on={listen.zhHant === variant}
                        onPress={() => void listen.choose({ zhHant: variant })}
                      />
                    );
                  })}
                </View>
                <Text style={[type.small, { color: colors.muted }]}>
                  {t('Remembered on this phone for next time.')}
                </Text>
              </>
            )}

            <SectionLabel>{t('Voice')}</SectionLabel>
            <Card>
              {candidates.map((voice) => {
                const enhanced = isEnhanced(voice);
                const selected = listen.voice?.id === voice.id;
                return (
                  <View key={voice.id} style={[styles.row, { gap: space.xs }]}>
                    <Pressable
                      testID={listenSheetTestIds.voice(voice.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => void listen.choose({ voiceId: voice.id })}
                      style={styles.voiceText}
                    >
                      <Text style={[type.body, { color: colors.text }]}>
                        {`${selected ? '✓ ' : ''}${
                          enhanced ? t('{voice} (Enhanced)', { voice: voice.name }) : voice.name
                        }`}
                      </Text>
                      <Text style={[type.small, { color: colors.muted }]}>
                        {!enhanced
                          ? t('Compact · on this phone')
                          : voice.needsDownload
                            ? t('Sounds more natural · a free download')
                            : t('Sounds more natural · on this phone')}
                      </Text>
                    </Pressable>
                    {voice.needsDownload ? (
                      <Pressable
                        testID={listenSheetTestIds.get(voice.id)}
                        accessibilityRole="button"
                        accessibilityLabel={t('Get {voice} Enhanced voice', { voice: voice.name })}
                        onPress={() => setBetterFor(voice)}
                        style={{
                          paddingHorizontal: space.sm,
                          paddingVertical: space.xs,
                          borderRadius: radius.pill,
                          borderWidth: 1.5,
                          borderColor: colors.border,
                        }}
                      >
                        <Text style={[type.small, { color: colors.text }]}>{t('Get')}</Text>
                      </Pressable>
                    ) : (
                      <Pressable
                        testID={listenSheetTestIds.try(voice.id)}
                        accessibilityRole="button"
                        accessibilityLabel={t('Try {voice}', { voice: voice.name })}
                        onPress={() => listen.previewVoice(voice.id)}
                        style={{
                          paddingHorizontal: space.sm,
                          paddingVertical: space.xs,
                          borderRadius: radius.pill,
                          borderWidth: 1.5,
                          borderColor: colors.border,
                        }}
                      >
                        <Text style={[type.small, { color: colors.text }]}>{t('Try')}</Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </Card>

            <SectionLabel>{t('Speed')}</SectionLabel>
            <View style={[styles.row, { gap: space.xs }]}>
              {RATES.map((rate) => (
                <Chip
                  key={rate}
                  testID={listenSheetTestIds.rate(rate)}
                  label={`${rate}×`}
                  on={listen.rate === rate}
                  onPress={() => void listen.choose({ rate })}
                />
              ))}
            </View>

            <PlaysOnChips />
          </>
        )}

        <Button
          testID={listenSheetTestIds.start}
          label={t('Start listening')}
          disabled={startOff}
          onPress={() => void start()}
        />
        {listen.error === 'couldntStart' && (
          <Text
            testID={listenSheetTestIds.couldntStart}
            style={[type.small, { color: colors.text }]}
          >
            {t("Couldn't start listening. Try again.")}
          </Text>
        )}
        {noVoice && (
          <Button
            testID={listenSheetTestIds.keepSubtitles}
            label={t('Keep reading subtitles')}
            variant="outline"
            onPress={listen.closeSheet}
          />
        )}
      </Sheet>
      {betterFor !== null && (
        <BetterVoiceSheet open voice={betterFor} onClose={() => setBetterFor(null)} />
      )}
    </>
  );
}

function NoVoice({ name }: { name: string }) {
  const listen = useAppListen();
  const { colors, type } = useTheme();
  const t = useT();
  const ios = Platform.OS === 'ios';
  return (
    <View testID={listenSheetTestIds.noVoice} style={{ gap: 8 }}>
      <Text style={[type.heading, { color: colors.text }]}>
        {t('This phone has no {language} voice.', { language: name })}
      </Text>
      <Text style={[type.body, { color: colors.text }]}>
        {t('Listen needs one to read the {language} lines aloud.', { language: name })}
      </Text>
      <Text style={[type.body, { color: colors.text }]}>
        {ios
          ? t(
              'Add one: Settings › Accessibility › Spoken Content › Voices › {language}, then come back.',
              {
                language: name,
              },
            )
          : t("Add one with the phone's voice installer, then come back.")}
      </Text>
      <Button
        testID={listenSheetTestIds.noVoiceAction}
        label={ios ? t('Open Settings') : t('Install a voice')}
        variant="outline"
        onPress={() => void listen.openVoiceInstaller()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  voiceText: { flex: 1 },
});
