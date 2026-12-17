import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AppLanguageProvider } from '../i18n/AppLanguage';

// Tests only: a Vitest render that needs an app language, or calls setLanguage, with no route above it.
export function FixedAppLanguage({
  language,
  children,
}: {
  language: string;
  children: ReactNode;
}) {
  return (
    <MemoryRouter>
      <AppLanguageProvider segment={language}>{children}</AppLanguageProvider>
    </MemoryRouter>
  );
}
