import { LedgerHead } from '../../../pages/decks/LedgerHead';
import type { PageRowView } from '../types';
import { PageRow, type PageRowKind } from './PageRow';
import { PAGES_LIST_TEST_IDS } from './testIds';

const COLUMNS = [
  { label: 'Page' },
  { label: "What it's for" },
  { label: 'Visibility' },
  { label: 'Used in' },
  { label: 'Length' },
  { label: 'Updated' },
  { label: 'Actions', hidden: true },
];

export type PageGroup = { kind: PageRowKind; label: string; rows: PageRowView[] };

// The groups under one table head. A group with no rows is left out.
export function PageTable({
  groups,
  duplicating,
  onDuplicate,
}: {
  groups: PageGroup[];
  duplicating: boolean;
  onDuplicate(row: PageRowView): void;
}) {
  return (
    <div className="panel overflow-x-auto">
      <table aria-label="Pages" className="w-full border-collapse text-meta">
        <LedgerHead columns={COLUMNS} />
        {groups
          .filter((group) => group.rows.length > 0)
          .map((group) => (
            <tbody
              key={group.kind}
              aria-label={group.label}
              data-testid={
                group.kind === 'yours'
                  ? PAGES_LIST_TEST_IDS.groupYours
                  : PAGES_LIST_TEST_IDS.groupPublic
              }
            >
              <tr>
                <th
                  scope="rowgroup"
                  colSpan={COLUMNS.length}
                  className="border-b border-edge bg-panel-2/60 px-3 py-1.5 text-left text-[11px] font-semibold tracking-wider text-ink-muted uppercase"
                >
                  {group.label}
                </th>
              </tr>
              {group.rows.map((row) => (
                <PageRow
                  key={row.id}
                  row={row}
                  kind={group.kind}
                  duplicating={duplicating}
                  onDuplicate={onDuplicate}
                />
              ))}
            </tbody>
          ))}
      </table>
    </div>
  );
}
