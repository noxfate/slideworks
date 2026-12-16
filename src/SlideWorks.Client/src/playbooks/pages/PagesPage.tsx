import { PAGES_TEST_IDS } from './testIds';

// The Pages list. TODO: replaced by the real list.
export function PagesPage() {
  return (
    <section data-testid={PAGES_TEST_IDS.listPage}>
      <h1 className="text-lg font-bold text-ink">Pages</h1>
    </section>
  );
}
