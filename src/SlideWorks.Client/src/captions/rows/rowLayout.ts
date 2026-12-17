import type { CaptionLine } from '../types';
import { splitWords } from './splitWords';

// The row engine (C1): lays a caption feed's words on two fixed rows. Pure: every function returns new state, and the
// same object when nothing changed. Times are ms from one monotonic clock; widths are CSS px.

export const ROWS = 2;
export type RowTimings = {
  fullAt: number;
  fadeAfterMs: number;
  fadeGapMs: number;
  fadeMs: number;
  rollMs: number;
};
export const ROW_TIMINGS: RowTimings = {
  fullAt: 0.9,
  fadeAfterMs: 4000,
  fadeGapMs: 2000,
  fadeMs: 700,
  rollMs: 280,
};

// Width in CSS px of `text` in the box's font. The hook passes a canvas measure; Vitest passes a fake.
export type Measure = (text: string) => number;

export type RowWord = {
  key: string; // `${seq}:${index}`, stable while the word is shown
  seq: number;
  index: number; // the word's place in its line's splitWords list
  text: string; // the word with the punctuation after it
  space: boolean; // the text had whitespace before this word (false for Thai)
  final: boolean; // false while it comes from a partial (D7: dimmer)
  lang: string;
  translated: boolean; // the final's flag; true for a partial's words
};
export type RowPhase = 'shown' | 'fading' | 'leaving';
export type Row = {
  id: number; // increases through the run; the React key
  slot: number; // 0 = top row, 1 = bottom row, -1 = rolled off the top
  words: RowWord[];
  phase: RowPhase; // 'fading' = silence fade (D3); 'leaving' = rolled off (slot -1)
  since: number | null; // ms when phase became fading or leaving; null while shown
};

// What the engine knows of a seq it has placed words for.
type Placed = { count: number; final: boolean; revision: number; text: string; lang: string };
// Engine bookkeeping: the hook and the view never read it.
type Engine = {
  placed: ReadonlyMap<number, Placed>;
  newest: number; // the highest seq with placed words
  faded: number; // rows faded since the last word was added
  nextId: number;
};

export type RowsState = {
  rows: readonly Row[]; // shown rows plus fading and leaving rows until their animation ends
  width: number; // px the next new row breaks at
  lastWordAt: number | null;
};

// What every state really is: a RowsState with its bookkeeping. Not exported; the public functions cast at their edge.
type EngineState = RowsState & { engine: Engine };

const EMPTY_ENGINE_ROWS: EngineState = {
  rows: [],
  width: 0,
  lastWordAt: null,
  engine: { placed: new Map(), newest: -Infinity, faded: 0, nextId: 0 },
};
export const EMPTY_ROWS: RowsState = EMPTY_ENGINE_ROWS;

export type RowInput = { lines: readonly CaptionLine[]; partial: CaptionLine | null };

export const rowsShown = (state: RowsState): boolean =>
  state.rows.some((row) => row.phase === 'shown');

const shownRows = (rows: readonly Row[]): Row[] => rows.filter((row) => row.phase === 'shown');

const fadeDue = (state: EngineState, timings: RowTimings): number | null =>
  state.lastWordAt === null || !rowsShown(state)
    ? null
    : state.lastWordAt + timings.fadeAfterMs + state.engine.faded * timings.fadeGapMs;

const endsAt = (row: Row, timings: RowTimings): number | null =>
  row.since === null || row.phase === 'shown'
    ? null
    : row.since + (row.phase === 'fading' ? timings.fadeMs : timings.rollMs);

// Runs the fades and removals due at `now`. A fade starts at its due time, not at `now`.
export function tickRows(
  state: RowsState,
  now: number,
  timings: RowTimings = ROW_TIMINGS,
): RowsState {
  return tick(state as EngineState, now, timings);
}

function tick(state: EngineState, now: number, timings: RowTimings): EngineState {
  let rows = state.rows;
  let faded = state.engine.faded;
  for (;;) {
    const at = fadeDue({ ...state, rows, engine: { ...state.engine, faded } }, timings);
    if (at === null || at > now) break;
    const top = shownRows(rows).reduce((a, b) => (a.slot <= b.slot ? a : b));
    rows = rows.map((row) => (row === top ? { ...row, phase: 'fading', since: at } : row));
    faded += 1;
  }
  const kept = rows.filter((row) => {
    const end = endsAt(row, timings);
    return end === null || end > now;
  });
  if (
    kept.length === state.rows.length &&
    faded === state.engine.faded &&
    kept.every((row, i) => row === state.rows[i])
  )
    return state;
  return { ...state, rows: kept, engine: { ...state.engine, faded } };
}

// The next time tickRows has something to do, or null when there is nothing left to change.
export function nextRowsChangeAt(
  state: RowsState,
  timings: RowTimings = ROW_TIMINGS,
): number | null {
  const times = state.rows.map((row) => endsAt(row, timings));
  times.push(fadeDue(state as EngineState, timings));
  const due = times.filter((time): time is number => time !== null);
  return due.length ? Math.min(...due) : null;
}

const rowText = (row: Row): string =>
  row.words.map((word, i) => (i > 0 && word.space ? ' ' : '') + word.text).join('');

// A mutable copy of the state for one layRows call.
type Work = {
  rows: Row[];
  placed: Map<number, Placed>;
  newest: number;
  faded: number;
  nextId: number;
  lastWordAt: number | null;
  dirty: boolean;
};

function startRow(work: Work, now: number): Row {
  const shown = shownRows(work.rows);
  const hasTop = shown.some((row) => row.slot === 0);
  const hasBottom = shown.some((row) => row.slot === 1);
  let slot = 1;
  if (shown.length === 0)
    slot = 0; // D4: the first line after a full fade, or the first ever, takes the top row
  else if (hasTop && hasBottom) {
    // Both rows are written: everything moves up one row, and the top one leaves.
    work.rows = work.rows.map((row) =>
      row.phase !== 'shown'
        ? row
        : row.slot === 0
          ? { ...row, slot: -1, phase: 'leaving', since: now }
          : { ...row, slot: 0 },
    );
  } else if (hasBottom) {
    // D5: the line left moves up to the top row, and the new line goes under it.
    work.rows = work.rows.map((row) => (row.phase === 'shown' ? { ...row, slot: 0 } : row));
  }
  const row: Row = { id: work.nextId, slot, words: [], phase: 'shown', since: null };
  work.nextId += 1;
  work.rows = [...work.rows, row];
  return row;
}

function addWord(
  work: Work,
  word: RowWord,
  now: number,
  measure: Measure,
  width: number,
  timings: RowTimings,
): void {
  const silent = work.lastWordAt !== null && now - work.lastWordAt >= timings.fadeAfterMs;
  let current = shownRows(work.rows).reduce<Row | null>(
    (a, b) => (a === null || b.slot > a.slot ? b : a),
    null,
  );
  let need = current === null || silent;
  if (!need && current && current.words.length > 0) {
    const text = rowText(current);
    const full = measure(text) >= timings.fullAt * width;
    const over = measure(text + (word.space ? ' ' : '') + word.text) > width;
    need = full || over;
  }
  if (need) current = startRow(work, now);
  const target = current as Row;
  const placed: Row = { ...target, words: [...target.words, word] };
  work.rows = work.rows.map((row) => (row === target ? placed : row));
  work.lastWordAt = now;
  work.faded = 0;
  work.dirty = true;
}

// Marks a seq's placed words final on every row (D15), with the final's translated flag.
function settleWords(work: Work, line: CaptionLine): void {
  work.rows = work.rows.map((row) =>
    row.words.some(
      (word) => word.seq === line.seq && (!word.final || word.translated !== line.translated),
    )
      ? {
          ...row,
          words: row.words.map((word) =>
            word.seq === line.seq ? { ...word, final: true, translated: line.translated } : word,
          ),
        }
      : row,
  );
}

// Takes one line's words that are not placed yet and places them. Where a placed word's text would change, a later
// revisions change is meant to decide it; for now a placed word keeps its first text.
function placeSeq(
  work: Work,
  line: CaptionLine,
  now: number,
  measure: Measure,
  width: number,
  timings: RowTimings,
): void {
  const held = work.placed.get(line.seq);
  // A late catch-up never goes into the middle.
  if (!held && line.seq < work.newest) return;
  const isFinal = line.kind === 'final';
  if (held?.final) return;
  const words = splitWords(line.text, line.lang);
  const count = held?.count ?? 0;
  for (let index = count; index < words.length; index += 1) {
    // The first word of a line is spaced from the words before it on the row (the view ignores it on a row's first word).
    const { text } = words[index];
    const space = index === 0 || words[index].space;
    addWord(
      work,
      {
        key: `${line.seq}:${index}`,
        seq: line.seq,
        index,
        text,
        space,
        final: false,
        lang: line.lang,
        translated: true,
      },
      now,
      measure,
      width,
      timings,
    );
  }
  // TODO: revisions replace this: a placed word whose text changed is revised on the row being written.
  const total = Math.max(count, words.length);
  if (total === 0) return;
  work.placed.set(line.seq, {
    count: total,
    final: isFinal,
    revision: isFinal ? line.revision : (held?.revision ?? -1),
    text: line.text,
    lang: line.lang,
  });
  work.newest = Math.max(work.newest, line.seq);
  if (isFinal) {
    settleWords(work, line);
    work.dirty = true;
  } else if (words.length > count) work.dirty = true;
}

// A final for a seq whose words are already final, at a revision no higher than the one seen, but with other text or
// language: the feed started again (a language switch). Mirrors mergeCaptionLines.
function isNewSource(state: EngineState, lines: readonly CaptionLine[]): boolean {
  return lines.some((line) => {
    const held = state.engine.placed.get(line.seq);
    return (
      held !== undefined &&
      held.final &&
      line.revision <= held.revision &&
      (line.text !== held.text || line.lang !== held.lang)
    );
  });
}

export function layRows(
  state: RowsState,
  input: RowInput,
  now: number,
  measure: Measure,
  width: number,
  timings: RowTimings = ROW_TIMINGS,
): RowsState {
  let base = tick(state as EngineState, now, timings);
  if (isNewSource(base, input.lines)) base = { ...EMPTY_ENGINE_ROWS, width };
  const work: Work = {
    rows: [...base.rows],
    placed: new Map(base.engine.placed),
    newest: base.engine.newest,
    faded: base.engine.faded,
    nextId: base.engine.nextId,
    lastWordAt: base.lastWordAt,
    dirty: false,
  };
  const newestFinal = input.lines.reduce((top, line) => Math.max(top, line.seq), -Infinity);
  for (const line of input.lines) placeSeq(work, line, now, measure, width, timings);
  // A partial at or below the newest final's seq is its own (or an older) line, already final: ignore it.
  if (input.partial && input.partial.seq > newestFinal)
    placeSeq(work, input.partial, now, measure, width, timings);
  if (!work.dirty) return base.width === width ? base : { ...base, width };
  const next: EngineState = {
    rows: work.rows,
    width,
    lastWordAt: work.lastWordAt,
    engine: { placed: work.placed, newest: work.newest, faded: work.faded, nextId: work.nextId },
  };
  return next;
}
