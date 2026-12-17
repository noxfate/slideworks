import { Fragment, type ReactNode } from 'react';
import styles from './CaptionRows.module.css';
import type { CaptionRowsView } from './useCaptionRows';
import type { Row, RowWord } from './rowLayout';

export type CaptionRowsIds = { row: string; line: string; partial: string; notTranslated?: string };

type Segment = { key: string; seq: number; final: boolean; lang: string; words: RowWord[] };

// A run of words on one row that share a seq and a final flag.
function segmentsOf(row: Row): Segment[] {
  const segments: Segment[] = [];
  const seen = new Map<number, number>();
  for (const word of row.words) {
    const last = segments.at(-1);
    if (last && last.seq === word.seq && last.final === word.final) {
      last.words.push(word);
      continue;
    }
    const count = seen.get(word.seq) ?? 0;
    seen.set(word.seq, count + 1);
    segments.push({
      key: `${word.seq}-${count}`,
      seq: word.seq,
      final: word.final,
      lang: word.lang,
      words: [word],
    });
  }
  return segments;
}

// A word is spaced from the one before it on its row, never from nothing: the row's first word has no space.
const textOf = (words: RowWord[], first: boolean): string =>
  words.map((word, i) => (!(first && i === 0) && word.space ? ' ' : '') + word.text).join('');

export function CaptionRows({
  view,
  ids,
  className,
  partialClassName,
  readingSeq,
  notTranslatedLabel,
}: {
  view: CaptionRowsView;
  ids: CaptionRowsIds;
  className?: string; // on the window: the screen's font and its --caption-row height
  partialClassName?: string; // added to partial segments
  readingSeq?: number | null; // Listen: segments of this seq are tinted
  notTranslatedLabel?: string; // the words of the tag after a line the translator failed (with ids.notTranslated)
}): ReactNode {
  // The key of each seq's last word: the "not translated" tag follows it.
  const { rows, shown, windowRef } = view;
  const lastKeyOf = new Map<number, string>();
  for (const row of rows) for (const word of row.words) lastKeyOf.set(word.seq, word.key);

  return (
    <div
      ref={windowRef}
      data-shown={shown}
      className={[styles.window, className].filter(Boolean).join(' ')}
    >
      {rows.map((row) => (
        <div
          key={row.id}
          data-testid={ids.row}
          data-slot={row.slot}
          data-phase={row.phase}
          className={[
            styles.row,
            row.phase === 'fading' && styles.fading,
            row.phase === 'leaving' && styles.leaving,
          ]
            .filter(Boolean)
            .join(' ')}
          style={{ transform: `translateY(calc(${row.slot} * var(--caption-row)))` }}
        >
          {segmentsOf(row).map((segment, at) => {
            const last = segment.words[segment.words.length - 1];
            const tag =
              ids.notTranslated !== undefined &&
              segment.final &&
              !last.translated &&
              lastKeyOf.get(segment.seq) === last.key;
            const reading = readingSeq === segment.seq;
            return (
              <Fragment key={segment.key}>
                <span
                  lang={segment.lang}
                  data-seq={segment.seq}
                  data-testid={segment.final ? ids.line : ids.partial}
                  data-reading={reading ? 'true' : undefined}
                  aria-hidden={segment.final ? undefined : true}
                  className={[
                    styles.segment,
                    !segment.final && (partialClassName ?? styles.heard),
                    reading && 'text-violet-300',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {textOf(segment.words, at === 0)}
                </span>
                {tag && (
                  <span
                    data-testid={ids.notTranslated}
                    className="ml-2 rounded-full bg-white/10 px-1.5 py-px align-middle text-[10px] text-(--sw-night-muted)"
                  >
                    {notTranslatedLabel}
                  </span>
                )}
              </Fragment>
            );
          })}
        </div>
      ))}
    </div>
  );
}
