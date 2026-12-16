import { Link } from 'react-router-dom';
import { PAGES_LIST_TEST_IDS } from './testIds';

// The list before there is a page to show.
export function PagesEmpty() {
  return (
    <div
      data-testid={PAGES_LIST_TEST_IDS.empty}
      className="panel grid justify-items-center gap-1 px-6 py-10 text-center"
    >
      <p className="max-w-lg text-meta text-ink-muted">
        No pages yet. A page is a block of prompt text you can pull into any playbook.
      </p>
      <Link to="/playbooks/pages/new" className="btn-primary mt-3">
        + New page
      </Link>
    </div>
  );
}
