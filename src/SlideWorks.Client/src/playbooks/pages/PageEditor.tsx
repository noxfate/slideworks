import { PAGES_TEST_IDS } from './testIds';

// One page's editor, at /playbooks/pages/new and /playbooks/pages/:id. TODO: replaced by the real editor.
export function PageEditor() {
  return (
    <section data-testid={PAGES_TEST_IDS.editorPage}>
      <h1 className="text-lg font-bold text-ink">Page</h1>
    </section>
  );
}
