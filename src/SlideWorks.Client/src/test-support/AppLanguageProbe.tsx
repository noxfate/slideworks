import { useTranslation } from 'react-i18next';
import { useAppLanguage } from '../i18n/AppLanguage';
import { useT } from '../i18n/useT';

// Component tests only: shows the app language a mount reached and the language of the i18n instance below it (x-pseudo for the dev pseudo-language), and a word through t.
export function AppLanguageProbe() {
  const { language, ui } = useAppLanguage();
  const t = useT();
  const { i18n } = useTranslation('app');
  return (
    <>
      <output data-testid="app-language">{`${language}|${ui}`}</output>
      <output data-testid="i18n-instance">{i18n.language}</output>
      <p data-testid="app-text">{t('Send')}</p>
    </>
  );
}
