import { beforeMount } from '@playwright/experimental-ct-react/hooks';
import { MemoryRouter } from 'react-router-dom';
import { AppLanguageProvider } from '../src/i18n/AppLanguage';
import '../src/index.css';

type HooksConfig = {
  route?: string;
  // Any catalogue code, or x-pseudo (C4). The app reads it as /{lang}/ would.
  lang?: string;
};

beforeMount<HooksConfig>(async ({ App, hooksConfig }) => {
  return (
    <MemoryRouter initialEntries={[hooksConfig?.route ?? '/']}>
      <AppLanguageProvider segment={hooksConfig?.lang ?? 'en'}>
        <App />
      </AppLanguageProvider>
    </MemoryRouter>
  );
});
