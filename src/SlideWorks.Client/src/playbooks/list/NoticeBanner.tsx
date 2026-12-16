import { useState } from 'react';
import { dismissPlaybookNotice, playbookFailure } from '../api';
import { PLAYBOOKS_TEST_IDS } from '../testIds';
import type { PlaybookNoticeView } from '../types';

// The one-time notice about playbooks' move from link and named sharing to Private / Public. The lines are the server's
// words. Got it dismisses it for good; a failed dismiss keeps it and says why.
export function NoticeBanner({ notice }: { notice: PlaybookNoticeView }) {
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (hidden) return null;

  const dismiss = async () => {
    setBusy(true);
    setError(null);
    try {
      await dismissPlaybookNotice();
      setHidden(true);
    } catch (failure) {
      setError(playbookFailure(failure).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside
      data-testid={PLAYBOOKS_TEST_IDS.notice}
      aria-label="Notice"
      className="panel grid gap-2 px-4 py-3"
    >
      {notice.lines.map((line, index) => (
        // The lines never change while the banner shows, and two playbooks with one name make equal lines.
        <p key={index} data-testid={PLAYBOOKS_TEST_IDS.noticeLine} className="text-meta text-ink">
          {line}
        </p>
      ))}
      {error !== null && (
        <p role="alert" data-testid={PLAYBOOKS_TEST_IDS.noticeError} className="text-meta text-bad">
          {error}
        </p>
      )}
      <div>
        <button
          type="button"
          data-testid={PLAYBOOKS_TEST_IDS.noticeDismiss}
          className="btn-primary py-1.5"
          disabled={busy}
          onClick={() => void dismiss()}
        >
          Got it
        </button>
      </div>
    </aside>
  );
}
