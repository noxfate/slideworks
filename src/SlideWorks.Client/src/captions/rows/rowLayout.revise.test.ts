import { describe, expect, it } from 'vitest';
import type { CaptionLine } from '../types';
import { EMPTY_ROWS, layRows, type Measure, type RowInput, type RowsState } from './rowLayout';

// 10 px a character, a space included; a box of 200 px holds 20 characters and closes a row at 18.
const measure: Measure = (text) => text.length * 10;
const WIDTH = 200;

const line = (
  seq: number,
  text: string,
  kind: 'partial' | 'final' = 'partial',
  more: Partial<CaptionLine> = {},
): CaptionLine => ({
  type: 'caption',
  seq,
  kind,
  lang: 'en',
  from: 'en',
  text,
  translated: true,
  slide: 0,
  revision: 0,
  ...more,
});
const feed = (lines: CaptionLine[], partial: CaptionLine | null = null): RowInput => ({
  lines,
  partial,
});
const lay = (state: RowsState, input: RowInput, now: number) =>
  layRows(state, input, now, measure, WIDTH);
const partial = (state: RowsState, seq: number, text: string, now: number, lang = 'en') =>
  lay(state, feed([], line(seq, text, 'partial', { lang })), now);
const texts = (state: RowsState) =>
  state.rows
    .filter((row) => row.phase === 'shown')
    .map((row) => row.words.map((w, i) => (i && w.space ? ' ' : '') + w.text).join(''));

describe('layRows revisions', () => {
  it('layRows_WhenPartialRevisesAWordOnTheRowBeingWritten_ShouldReplaceIt', () => {
    const first = partial(EMPTY_ROWS, 1, 'helo there', 0);
    const next = partial(first, 1, 'hello there', 10);
    expect(texts(next)).toEqual(['hello there']);
    expect(next.rows[0].words.map((w) => w.key)).toEqual(['1:0', '1:1']);
  });

  it('layRows_WhenPartialRevisesAWordOnARolledUpRow_ShouldKeepTheShownText', () => {
    const first = partial(EMPTY_ROWS, 1, 'aaaaaaaaa bbbbbbbb cc', 0);
    expect(texts(first)).toEqual(['aaaaaaaaa bbbbbbbb', 'cc']);
    const next = partial(first, 1, 'AAAAAAAAA bbbbbbbb cc', 10);
    expect(texts(next)).toEqual(['aaaaaaaaa bbbbbbbb', 'cc']);
  });

  it('layRows_WhenARevisedWordNoLongerFits_ShouldMoveItAndTheWordsAfterItToANewRow', () => {
    const first = partial(EMPTY_ROWS, 1, 'aaaaaaaaa bbb cc dd', 0);
    expect(texts(first)).toEqual(['aaaaaaaaa bbb cc dd']);
    const next = partial(first, 1, 'aaaaaaaaa bbbbbbbbbbb cc dd', 10);
    expect(texts(next)).toEqual(['aaaaaaaaa', 'bbbbbbbbbbb cc dd']);
    expect(next.rows.map((r) => r.slot)).toEqual([0, 1]);
  });

  it('layRows_WhenThatMoveNeedsAThirdRow_ShouldRollUp', () => {
    const first = partial(EMPTY_ROWS, 1, 'aaaaaaaaa bbbbbbbb cc dd ee', 0);
    expect(texts(first)).toEqual(['aaaaaaaaa bbbbbbbb', 'cc dd ee']);
    const longer = partial(first, 1, 'aaaaaaaaa bbbbbbbb cc dddddddddddddddddd ee', 10);
    expect(texts(longer)).toEqual(['dddddddddddddddddd', 'ee']);
    // 'cc' was pushed up and off by the second move
    expect(longer.rows.filter((r) => r.phase === 'leaving')).toHaveLength(2);
  });

  it('layRows_WhenPartialShrinks_ShouldRemoveTheExtraWordsOnlyFromTheRowBeingWritten', () => {
    const first = partial(EMPTY_ROWS, 1, 'aaaaaaaaa bbbbbbbb cc dd ee', 0);
    const shrunk = partial(first, 1, 'aaaaaaaaa bbbbbbbb cc', 10);
    expect(texts(shrunk)).toEqual(['aaaaaaaaa bbbbbbbb', 'cc']);
    const toTop = partial(first, 1, 'aaaaaaaaa', 10);
    expect(texts(toTop)).toEqual(['aaaaaaaaa bbbbbbbb']);
  });

  it('layRows_WhenAFinalComesAgainWithAHigherRevision_ShouldApplyTheSameRules', () => {
    const final = lay(EMPTY_ROWS, feed([line(1, 'aaaaaaaaa bbbbbbbb cc dd', 'final')]), 0);
    const again = lay(
      final,
      feed([line(1, 'AAAAAAAAA bbbbbbbb CC dd ee', 'final', { revision: 1 })]),
      10,
    );
    expect(texts(again)).toEqual(['aaaaaaaaa bbbbbbbb', 'CC dd ee']);
    expect(again.rows.every((r) => r.words.every((w) => w.final))).toBe(true);
  });

  it('layRows_WhenTheFirstFinalIsShorterThanItsPartial_ShouldShortenTheRowBeingWritten', () => {
    const first = partial(EMPTY_ROWS, 1, 'one two three four', 0);
    const settled = lay(first, feed([line(1, 'one two', 'final')]), 10);
    expect(texts(settled)).toEqual(['one two']);
    expect(settled.rows[0].words.every((w) => w.final)).toBe(true);
  });

  it('layRows_WhenAFinalComesAgainAtTheSameRevision_ShouldChangeNothing', () => {
    const final = lay(EMPTY_ROWS, feed([line(1, 'hello world', 'final', { revision: 2 })]), 0);
    expect(lay(final, feed([line(1, 'hello world', 'final', { revision: 2 })]), 10)).toBe(final);
  });

  it('layRows_WhenAWordChangesInPlace_ShouldNotResetTheSilence', () => {
    const first = partial(EMPTY_ROWS, 1, 'helo there', 100);
    const next = partial(first, 1, 'hello there', 900);
    expect(texts(next)).toEqual(['hello there']);
    expect(next.lastWordAt).toBe(100);
  });

  it('layRows_WhenAWordChangesCase_ShouldReplaceIt', () => {
    const first = partial(EMPTY_ROWS, 1, 'a small step', 0);
    expect(texts(partial(first, 1, 'a Small step', 10))).toEqual(['a Small step']);
  });

  it('layRows_WhenOneRevisionTouchesARolledUpRowAndTheRowBeingWritten_ShouldChangeOnlyTheSecond', () => {
    const first = partial(EMPTY_ROWS, 1, 'aaaaaaaaa bbbbbbbb cc dd', 0);
    const next = partial(first, 1, 'AAAAAAAAA bbbbbbbb CC dd', 10);
    expect(texts(next)).toEqual(['aaaaaaaaa bbbbbbbb', 'CC dd']);
  });

  it('layRows_WhenThaiRevisionChangesTheWordCount_ShouldReflowOnlyTheRowBeingWritten', () => {
    const hi = 'สวัสดีครับ';
    const first = partial(EMPTY_ROWS, 1, hi.repeat(3), 0, 'th');
    const rows = texts(first);
    expect(rows.length).toBeGreaterThan(1);
    const next = partial(first, 1, `${hi}${hi}สวัสดี`, 10, 'th');
    expect(texts(next)).toHaveLength(2);
    expect(texts(next)[0]).toBe(rows[0]);
    expect(texts(next)[1]).toBe('สวัสดี');
    expect(next.rows.flatMap((r) => r.words).length).toBeLessThan(
      first.rows.flatMap((r) => r.words).length,
    );
  });

  it('layRows_WhenTheRowBeingWrittenIsFading_ShouldDropTheRevision', () => {
    const first = partial(EMPTY_ROWS, 1, 'helo there', 0);
    const next = partial(first, 1, 'hello there', 4000);
    expect(next.rows.flatMap((r) => r.words.map((w) => w.text))).toEqual(['helo', 'there']);
  });

  it('layRows_WhenTheFirstWordOfTheRowChangesAndTheRowOverflows_ShouldKeepItAndMoveTheRest', () => {
    const first = partial(EMPTY_ROWS, 1, 'aaaaaaaaa bbbbbbbb cc dd ee ff', 0);
    expect(texts(first)).toEqual(['aaaaaaaaa bbbbbbbb', 'cc dd ee ff']);
    const next = partial(first, 1, 'aaaaaaaaa bbbbbbbb cccccccccccccccc dd ee ff', 10);
    expect(texts(next)).toEqual(['cccccccccccccccc dd', 'ee ff']);
    // a first word wider than the box stays alone on its row; the rest start a new one
    const wide = partial(first, 1, `aaaaaaaaa bbbbbbbb ${'c'.repeat(25)} dd ee ff`, 10);
    expect(texts(wide)).toEqual(['c'.repeat(25), 'dd ee ff']);
  });

  it('layRows_WhenAnOlderFinalGrowsBesideANewerSeqOnTheRowBeingWritten_ShouldInsertAfterItsWords', () => {
    const both = lay(EMPTY_ROWS, feed([line(1, 'one two', 'final'), line(2, 'three', 'final')]), 0);
    const grown = lay(both, feed([line(1, 'one two extra', 'final', { revision: 1 })]), 10);
    expect(texts(grown)).toEqual(['one two extra three']);
    expect(grown.rows[0].words.map((w) => w.key)).toEqual(['1:0', '1:1', '1:2', '2:0']);
    expect(grown.lastWordAt).toBe(10);
    // what no longer fits moves to a new row, which can roll up
    const wide = lay(
      lay(EMPTY_ROWS, feed([line(1, 'one two', 'final'), line(2, 'three four', 'final')]), 0),
      feed([line(1, 'one two extraextraextra', 'final', { revision: 1 })]),
      10,
    );
    expect(texts(wide)).toEqual(['extraextraextra', 'three four']);
  });

  it('layRows_WhenAnOlderFinalGrowsBesideANewerSeqOnAFrozenRow_ShouldDropTheExtraWords', () => {
    const both = lay(
      EMPTY_ROWS,
      feed([line(1, 'aaaaaaaaa bbbbbbbb', 'final'), line(2, 'cc', 'final')]),
      0,
    );
    const grown = lay(
      both,
      feed([line(1, 'aaaaaaaaa bbbbbbbb extra', 'final', { revision: 1 })]),
      10,
    );
    expect(texts(grown)).toEqual(['aaaaaaaaa bbbbbbbb', 'cc']);
  });

  it('layRows_WhenAPartialChangesLanguageAtItsFirstFinal_ShouldReplaceTheWordsWithTheFinalsLanguage', () => {
    const first = partial(EMPTY_ROWS, 1, 'helo', 0);
    const settled = lay(
      first,
      feed([line(1, 'bonjour', 'final', { lang: 'fr', translated: false })]),
      10,
    );
    expect(settled.rows).toHaveLength(1);
    expect(settled.rows[0].id).toBe(first.rows[0].id);
    const [word] = settled.rows[0].words;
    expect(word).toMatchObject({ text: 'bonjour', lang: 'fr', translated: false, final: true });
  });

  it('layRows_WhenAResizeAndARevisionComeInOneCall_ShouldOverflowAgainstTheWidthTheRowsWereLaidOutAt', () => {
    const first = partial(EMPTY_ROWS, 1, 'aaaaaaaaa bbbbbbbb cc dd', 0);
    const next = layRows(
      first,
      feed([], line(1, 'aaaaaaaaa bbbbbbbb ccc dd', 'partial')),
      10,
      measure,
      50,
    );
    // 'ccc dd' fits at the 200 px the rows were laid out at: no move, even though the box is now 50 px
    expect(texts(next)).toEqual(['aaaaaaaaa bbbbbbbb', 'ccc dd']);
    const long = layRows(
      first,
      feed([], line(1, 'aaaaaaaaa bbbbbbbb cc dddddddddddddddddd', 'partial')),
      10,
      measure,
      100,
    );
    // the moved word starts a row, which breaks at the new width
    expect(texts(long)).toEqual(['cc', 'dddddddddddddddddd']);
    expect(long.width).toBe(100);
  });

  it('layRows_WhenAFinalHasTheSameTextInAnotherLanguage_ShouldRetagTheWords', () => {
    const first = partial(EMPTY_ROWS, 1, 'hello there', 0);
    const settled = lay(
      first,
      feed([line(1, 'hello there', 'final', { lang: 'fr', translated: false })]),
      10,
    );
    expect(settled.rows[0].words.map((w) => w.lang)).toEqual(['fr', 'fr']);
    expect(settled.rows[0].words.every((w) => !w.translated && w.final)).toBe(true);
  });

  it('layRows_WhenAnOlderFinalChangesAndGrowsBesideANewerSeq_ShouldChangeThenInsertInOrder', () => {
    const both = lay(EMPTY_ROWS, feed([line(1, 'one two', 'final'), line(2, 'three', 'final')]), 0);
    const next = lay(both, feed([line(1, 'ONE two extra', 'final', { revision: 1 })]), 10);
    expect(texts(next)).toEqual(['ONE two extra three']);
    // when the growth overflows, the reflow still keeps the order
    const wide = lay(
      lay(EMPTY_ROWS, feed([line(1, 'one two', 'final'), line(2, 'three four', 'final')]), 0),
      feed([line(1, 'ONE two extraextraextra', 'final', { revision: 1 })]),
      10,
    );
    expect(texts(wide)).toEqual(['extraextraextra', 'three four']);
  });
});
