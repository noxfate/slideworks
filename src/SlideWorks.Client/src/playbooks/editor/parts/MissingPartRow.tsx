import { PARTS_TEST_IDS } from './testIds';
import type { PagePart } from './partsModel';

export type MissingPartRowProps = {
  index: number;
  last: boolean;
  part: PagePart;
  readOnly: boolean;
  onMove(by: -1 | 1): void;
  onRemove(): void;
  onFindAnother(): void;
};

// A page that is gone for this reader: who took it away and when, and what the runs do about it (D2).
export function MissingPartRow({
  index,
  last,
  part,
  readOnly,
  onMove,
  onRemove,
  onFindAnother,
}: MissingPartRowProps) {
  const missing = part.missing;
  const who = part.owner ?? 'You';
  const text =
    missing === null
      ? ''
      : missing.why === 'private'
        ? `${who} made this page private on ${missing.since}. Runs skip this part, and the agent says so at the end.`
        : `${who} deleted this page on ${missing.since}. Runs skip this part.`;
  return (
    <li data-testid={PARTS_TEST_IDS.part} className="panel grid gap-1 border-warn p-3">
      <div className="flex items-center gap-2">
        <span className="text-meta text-ink-muted">{index + 1}</span>
        <b data-testid={PARTS_TEST_IDS.partName} className="text-ink">
          {part.name}
        </b>
        {!readOnly && (
          <span className="ml-auto flex gap-1">
            <button
              type="button"
              data-testid={PARTS_TEST_IDS.moveUp}
              className="btn-ghost"
              aria-label={`Move ${part.name} up`}
              disabled={index === 0}
              onClick={() => onMove(-1)}
            >
              ↑
            </button>
            <button
              type="button"
              data-testid={PARTS_TEST_IDS.moveDown}
              className="btn-ghost"
              aria-label={`Move ${part.name} down`}
              disabled={last}
              onClick={() => onMove(1)}
            >
              ↓
            </button>
          </span>
        )}
      </div>
      <p data-testid={PARTS_TEST_IDS.missing} className="text-meta text-warn">
        {text}
      </p>
      {!readOnly && (
        <div className="flex gap-2">
          <button
            type="button"
            data-testid={PARTS_TEST_IDS.findAnother}
            className="btn-ghost"
            aria-label={`Find another page… for ${part.name}`}
            onClick={onFindAnother}
          >
            Find another page…
          </button>
          <button
            type="button"
            data-testid={PARTS_TEST_IDS.remove}
            className="btn-ghost"
            aria-label={`Remove ${part.name}`}
            onClick={onRemove}
          >
            Remove
          </button>
        </div>
      )}
    </li>
  );
}
