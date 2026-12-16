import { PAGES_TEST_IDS } from './testIds';

export type PageViewPanelProps = {
  // The page to show, or null while the panel is closed.
  pageId: string | null;
  onClose(): void;
};

// Shows a page's text beside a playbook. TODO: replaced by the real panel.
export function PageViewPanel({ pageId, onClose }: PageViewPanelProps) {
  if (pageId === null) return null;
  return (
    <aside data-testid={PAGES_TEST_IDS.viewPanel}>
      <h2 className="text-base font-bold text-ink">Page</h2>
      <button type="button" className="btn-ghost" onClick={onClose}>
        Close
      </button>
    </aside>
  );
}
