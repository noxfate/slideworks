// The translation log's talk view (SW-1462 C4) as a typed fixture, built from
// src/contracts/screens/admin-translation-log-talk.json. Each call returns a fresh copy, so a test may change its own.
//
// The sample: "Q3 roadmap" in ja and th. Line 1 is translated to both and has a revision and a cleanup outcome; line 2
// went to ja only, unreachable, delivered as heard with no model.
import sampleJson from '@contracts/screens/admin-translation-log-talk.json' with { type: 'json' };
import type { TranslationLogTalkView } from '../../admin/translations/log/talk/types';
import type { Widen } from './widen';

const SAMPLE = sampleJson satisfies Widen<TranslationLogTalkView>;

export function translationLogTalk(): TranslationLogTalkView {
  return structuredClone(SAMPLE) as TranslationLogTalkView;
}
