// The translation log's talk view (C4), as GET /api/admin/translation-log/{runId} answers it. Pre-formatted by the
// server: dates are strings, ms values are integers, and the nullable paths are the ones named here.
export type TranslationLogDelivery = {
  lang: string;
  text: string | null;
  // TranslationOutcome, camelCase: 'translated' or one of the reasons a line went out untranslated.
  outcome: string;
  model: string | null;
  translateMs: number;
  sendMs: number;
};

export type TranslationLogLine = {
  seq: number;
  at: string;
  slide: number;
  heardLang: string;
  heard: string | null;
  cleaned: string | null;
  revised: string | null;
  // CleanupOutcome, camelCase.
  cleanupOutcome: string | null;
  deliveries: TranslationLogDelivery[];
};

export type TranslationLogTalkView = {
  runId: string;
  deckId: string;
  deckTitle: string;
  started: string;
  languages: string[];
  lines: TranslationLogLine[];
};
