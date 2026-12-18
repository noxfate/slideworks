import { useState } from 'react';
import { ADMIN_TRANSLATIONS_TEST_IDS } from '../testIds';
import type { AdminTranslationsPartProps } from '../types';
import { ClearAllDialog } from './ClearAllDialog';
import { TalksList } from './TalksList';
import { TRANSLATION_LOG_TEST_IDS as IDS } from './testIds';
import { TranslationLogSwitch } from './TranslationLogSwitch';
import { LIST_LOAD_FAILED, useTranslationLog } from './useTranslationLog';

// The Translation log tab (SW-1462 D12): the switch, the logged talks and Clear all logs. The talks list is its own
// request (useTranslationLog); the switch comes from the page's view.
export function TranslationLogTab(props: AdminTranslationsPartProps) {
  const { state, reload, retry, replace } = useTranslationLog();
  const [clearing, setClearing] = useState(false);
  const { toast } = props;

  const talks = state.kind === 'loaded' ? state.view.talks : [];

  return (
    <div data-testid={ADMIN_TRANSLATIONS_TEST_IDS.logPanel} className="grid gap-4">
      <TranslationLogSwitch {...props} onChanged={reload} />
      {state.kind === 'loading' && (
        <p data-testid={IDS.loading} className="text-meta text-ink-muted">
          Loading…
        </p>
      )}
      {state.kind === 'failed' && (
        <div role="alert" data-testid={IDS.failed} className="panel grid gap-2 px-4 py-3 text-meta">
          <p className="text-bad">{LIST_LOAD_FAILED}</p>
          <div>
            <button type="button" data-testid={IDS.retry} className="btn-ghost" onClick={retry}>
              Try again
            </button>
          </div>
        </div>
      )}
      {state.kind === 'loaded' && talks.length === 0 && (
        <p data-testid={IDS.empty} className="panel px-4 py-3 text-meta text-ink-muted">
          {state.view.on ? 'No talks logged yet.' : 'The log is off. No talks are logged.'}
        </p>
      )}
      {talks.length > 0 && (
        <>
          <TalksList talks={talks} />
          <div>
            <button
              type="button"
              data-testid={IDS.clearAll}
              className="btn-ghost"
              onClick={() => setClearing(true)}
            >
              Clear all logs
            </button>
          </div>
        </>
      )}
      <ClearAllDialog
        open={clearing}
        onClose={(list) => {
          setClearing(false);
          if (list !== null) {
            replace(list);
            toast("Every talk's text cleared.");
          }
        }}
      />
    </div>
  );
}
