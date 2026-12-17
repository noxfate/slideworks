import { Navigate, useParams } from 'react-router-dom';
import { languageFromSegment } from '@slideworks/core/i18n/i18n';
import { PSEUDO_LANGUAGE } from '../i18n/pseudoLanguage';
import { GuestPage } from './GuestPage';
import { JoinCodePage } from './JoinCodePage';

const SIX_DIGITS = /^[1-9]\d{5}$/;

// The guest routes: /j/:code, /:code and /join, each with an optional language segment in front (C10). Only a join code
// (six digits, the first not 0) reaches GuestPage, and only a catalogue language (or the dev pseudo-language) is a
// segment; anything else behaves as it did before the language routes: it goes to /decks.
export function GuestRoute({ join = false }: { join?: boolean }) {
  const { code = '', lang } = useParams();
  const knownLanguage =
    lang === undefined ||
    languageFromSegment(lang) !== null ||
    (PSEUDO_LANGUAGE && lang === 'x-pseudo');
  if (!knownLanguage) return <Navigate to="/decks" replace />;
  if (join) return <JoinCodePage />;
  return SIX_DIGITS.test(code) ? <GuestPage /> : <Navigate to="/decks" replace />;
}
