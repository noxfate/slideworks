// The translation log's talks list (SW-1462 C4), as GET /api/admin/translation-log answers it and as both clears answer.
// Pre-formatted by the server: `started` is a display string.
export type TranslationLogTalkRow = {
  runId: string;
  deckId: string;
  deckTitle: string;
  started: string;
  // Language codes: the heard languages first, then the delivery languages.
  languages: string[];
  lines: number;
};

export type TranslationLogListView = {
  on: boolean;
  talks: TranslationLogTalkRow[];
};
