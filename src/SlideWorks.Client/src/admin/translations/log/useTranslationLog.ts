import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../api/client';
import type { TranslationLogListView } from './types';

export const TRANSLATION_LOG_API = '/api/admin/translation-log';
export const LIST_LOAD_FAILED = "The translation log didn't load.";

export type TranslationLogState =
  { kind: 'loading' } | { kind: 'loaded'; view: TranslationLogListView } | { kind: 'failed' };

// The tab's own read of GET /api/admin/translation-log. `reload` reads it again (after the switch changes; the list on
// screen stays until the answer comes, and "Try again" shows Loading…), and `replace` takes the list a clear answers with.
export function useTranslationLog() {
  const [state, setState] = useState<TranslationLogState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.get<TranslationLogListView>(TRANSLATION_LOG_API).then(
      (view) => active && setState({ kind: 'loaded', view }),
      () => active && setState({ kind: 'failed' }),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const retry = useCallback(() => {
    setState({ kind: 'loading' });
    setAttempt((n) => n + 1);
  }, []);
  const replace = useCallback(
    (view: TranslationLogListView) => setState({ kind: 'loaded', view }),
    [],
  );

  return { state, reload, retry, replace };
}
