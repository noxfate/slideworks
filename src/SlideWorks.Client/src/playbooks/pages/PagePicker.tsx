import { PAGES_TEST_IDS } from './testIds';
import type { PageRowView } from './types';

export type PagePickerProps = {
  open: boolean;
  playbookName: string;
  // The ids of the pages already in the playbook.
  inPlaybook: string[];
  onPick(row: PageRowView): void;
  onClose(): void;
};

// Picks a page to add to a playbook. TODO: replaced by the real picker.
export function PagePicker({ open, onClose }: PagePickerProps) {
  if (!open) return null;
  return (
    <section data-testid={PAGES_TEST_IDS.picker}>
      <h2 className="text-base font-bold text-ink">Add a page</h2>
      <button type="button" className="btn-ghost" onClick={onClose}>
        Close
      </button>
    </section>
  );
}
