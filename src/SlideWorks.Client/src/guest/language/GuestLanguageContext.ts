import { createContext, useContext } from 'react';
import { languageSegment } from '@slideworks/core/i18n';

// The language the phone asked for (its start or its pick), or null while the deck's translations are off or it asked for
// none. It doesn't depend on the audience state, whose language is null in the lobby and after the talk. The guest's re-reads
// (poll, answer, open response) send it as the first path segment (/th/api/join/…).
export const GuestLanguageContext = createContext<string | null>(null);

export const useGuestLanguageCode = () => useContext(GuestLanguageContext);

// The path segment a re-read adds before /api: '/th', '/zh-hant', empty with no language.
export const languagePath = (language: string | null | undefined) =>
  languageSegment(language ?? null);
