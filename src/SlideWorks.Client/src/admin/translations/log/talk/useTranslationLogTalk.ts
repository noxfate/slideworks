import { useCallback, useEffect, useState } from 'react';
import { ApiError, api } from '../../../../api/client';
import type { TranslationLogTalkView } from './types';

export const TRANSLATION_LOG_API = '/api/admin/translation-log';
export const TALK_LOAD_FAILED = "This talk's log didn't load.";

export type TranslationLogTalkState =
  | { kind: 'loading' }
  | { kind: 'loaded'; view: TranslationLogTalkView }
  // A 404 carries the server's own words; any other failure shows the fixed text with Try again.
  | { kind: 'notFound'; message: string }
  | { kind: 'failed' };

// The talk page's one read of GET /api/admin/translation-log/{runId}; `reload` reads it again.
export function useTranslationLogTalk(runId: string) {
  const [state, setState] = useState<TranslationLogTalkState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.get<TranslationLogTalkView>(`${TRANSLATION_LOG_API}/${runId}`).then(
      (view) => active && setState({ kind: 'loaded', view }),
      (error: unknown) =>
        active &&
        setState(
          error instanceof ApiError && error.status === 404
            ? { kind: 'notFound', message: error.message }
            : { kind: 'failed' },
        ),
    );
    return () => {
      active = false;
    };
  }, [runId, attempt]);

  const reload = useCallback(() => {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { state, reload };
}
