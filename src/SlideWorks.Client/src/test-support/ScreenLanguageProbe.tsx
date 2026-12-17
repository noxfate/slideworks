import { useTranslation } from 'react-i18next';

// Component tests only: prints the language of the nearest i18n provider, since the catalogue files cannot tell two languages
// apart by their words until they are filled.
export function ScreenLanguageProbe() {
  const { i18n } = useTranslation('app');
  return <i data-testid="probe-screen-language">{i18n.language}</i>;
}
