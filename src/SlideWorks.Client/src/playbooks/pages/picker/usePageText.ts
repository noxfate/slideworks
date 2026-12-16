import { useEffect, useState } from 'react';
import { getPage, pageFailure } from '../api';
import type { PageEditorView } from '../types';

export const PAGE_GONE =
  "This page isn't there for you any more. Its owner may have made it private or deleted it.";

export type PageText =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'loaded'; page: PageEditorView }
  // A 404 is `gone`; any other failure carries the sentence to show.
  | { kind: 'gone' }
  | { kind: 'failed'; message: string };

// Loads one page's text with GET /api/pages/{id}; null means nothing to load.
export function usePageText(id: string | null): PageText {
  const [state, setState] = useState<{ id: string; result: PageText } | null>(null);
  useEffect(() => {
    if (id === null) return;
    let current = true;
    getPage(id).then(
      (page) => {
        if (current) setState({ id, result: { kind: 'loaded', page } });
      },
      (error: unknown) => {
        if (!current) return;
        const failure = pageFailure(error);
        setState({
          id,
          result:
            failure.status === 404
              ? { kind: 'gone' }
              : { kind: 'failed', message: failure.message },
        });
      },
    );
    return () => {
      current = false;
      // The next load starts from nothing, so an earlier answer for this id never shows while the new one is pending.
      setState(null);
    };
  }, [id]);
  if (id === null) return { kind: 'idle' };
  return state?.id === id ? state.result : { kind: 'loading' };
}
