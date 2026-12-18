// The translation log's talks list (SW-1462 C4) as a typed fixture, built from
// src/contracts/screens/admin-translation-log.json. Each call returns a fresh copy, so a test may change its own.
//
// The sample: the log is on, with "Q3 roadmap" (en, ja, th; 2 lines) and "Team offsite" (en, ja; 14 lines).
import sampleJson from '@contracts/screens/admin-translation-log.json' with { type: 'json' };
import type { TranslationLogListView } from '../../admin/translations/log/types';
import type { Widen } from './widen';

const SAMPLE = sampleJson satisfies Widen<TranslationLogListView>;

export function translationLog(): TranslationLogListView {
  return structuredClone(SAMPLE) as TranslationLogListView;
}
