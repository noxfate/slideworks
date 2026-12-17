// Every catalogue file, imported once, here (C2). The loader (index.ts) builds the resources from these. Nobody edits
// this file after it was written: the extractor rewrites the JSON files' contents, never this list. No import.meta.glob
// and no require.context, so Vite, Playwright CT and Metro all read it the same way.
import common from './source/common.json';
import guestLanguage from './source/guest-language.json';
import guestListen from './source/guest-listen.json';
import guestShell from './source/guest-shell.json';
import nativeListen from './source/native-listen.json';
import nativeShell from './source/native-shell.json';
import polls from './source/polls.json';
import qaAsk from './source/qa-ask.json';
import qaList from './source/qa-list.json';
import qaRow from './source/qa-row.json';
import screen from './source/screen.json';

import de from './de.json';
import es from './es.json';
import fr from './fr.json';
import id from './id.json';
import it from './it.json';
import ja from './ja.json';
import ko from './ko.json';
import ms from './ms.json';
import nl from './nl.json';
import pt from './pt.json';
import th from './th.json';
import vi from './vi.json';
import zhHans from './zh-Hans.json';
import zhHant from './zh-Hant.json';

export const sourceFiles = [
  common,
  guestLanguage,
  guestListen,
  guestShell,
  nativeListen,
  nativeShell,
  polls,
  qaAsk,
  qaList,
  qaRow,
  screen,
];

export const languageFiles: Record<string, Record<string, string>> = {
  de,
  es,
  fr,
  id,
  it,
  ja,
  ko,
  ms,
  nl,
  pt,
  th,
  vi,
  'zh-Hans': zhHans,
  'zh-Hant': zhHant,
};
