import { Text } from 'react-native';
import { useT } from '../i18n/useT';
import { useTheme } from '../theme';
import { Button, Sheet } from '../ui';
import type { NativeVoice } from '../../modules/live-speech/src/LiveSpeech.types';
import { listenLanguageName } from './listenLanguageName';
import { listenSheetTestIds } from './listenSheetTestIds';
import { listenTestIds } from './testIds';
import { useAppListen } from './useAppListen';

export type BetterVoiceSheetProps = {
  open?: boolean;
  /** The Enhanced voice to download. */
  voice?: NativeVoice | null;
  onClose?: () => void;
};

// How to get the Enhanced voice (C12). iOS can't download voices for an app, so the button opens Settings; on Android
// it opens the voice installer. Closed unless the Listen sheet opens it.
export function BetterVoiceSheet({ open = false, voice = null, onClose }: BetterVoiceSheetProps) {
  const listen = useAppListen();
  const { colors, type } = useTheme();
  const t = useT();
  const language = listenLanguageName(listen.language ?? '');
  const close = () => onClose?.();
  return (
    <Sheet
      testID={listenTestIds.betterVoiceSheet}
      open={open}
      onClose={close}
      title={t('Get the Enhanced {language} voice', { language })}
    >
      <Text style={[type.body, { color: colors.text }]}>
        {t("iOS doesn't let apps download voices, so this opens Settings.")}
      </Text>
      <Text style={[type.body, { color: colors.text }]}>{t('1. Settings › Accessibility')}</Text>
      <Text style={[type.body, { color: colors.text }]}>{t('2. Spoken Content › Voices')}</Text>
      <Text style={[type.body, { color: colors.text }]}>
        {t('3. {language} › {voice} (Enhanced) › Download', { language, voice: voice?.name ?? '' })}
      </Text>
      <Text style={[type.body, { color: colors.text }]}>
        {t('4. Come back: SlideWorks picks it up.')}
      </Text>
      <Text style={[type.small, { color: colors.muted }]}>
        {t('On Android this button opens the voice installer directly.')}
      </Text>
      <Button
        testID={listenSheetTestIds.betterOpenSettings}
        label={t('Open Settings')}
        onPress={() => {
          void listen.openVoiceInstaller();
          close();
        }}
      />
      <Button
        testID={listenSheetTestIds.betterNotNow}
        label={t('Not now')}
        variant="outline"
        onPress={close}
      />
    </Sheet>
  );
}
