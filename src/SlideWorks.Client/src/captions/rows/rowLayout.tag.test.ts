import { describe, expect, it } from 'vitest';
import type { CaptionLine } from '../types';
import { EMPTY_ROWS, layRows, type Measure, type RowInput, type RowsState } from './rowLayout';

// 10 px a character, a space included; a box of 200 px holds 20 characters and closes a row at 18.
const measure: Measure = (text) => text.length * 10;
const WIDTH = 200;
const TAG = 'not translated'; // 14 characters, 15 with its space

const line = (
  seq: number,
  text: string,
  kind: 'partial' | 'final' = 'final',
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
const lay = (state: RowsState, input: RowInput, now: number, tag?: string) =>
  layRows(state, input, now, measure, WIDTH, undefined, tag === undefined ? undefined : { tag });
const texts = (state: RowsState) =>
  state.rows
    .filter((row) => row.phase === 'shown')
    .map((row) => row.words.map((w, i) => (i && w.space ? ' ' : '') + w.text).join(''));

describe('layRows tag', () => {
  it('layRows_WhenTagWouldOverflowTheLastWord_ShouldStartANewRow', () => {
    // "aaaa bbbb" is 9 characters: the last word fits alone but not with " not translated" after it.
    const input = feed([line(1, 'aaaa bbbb', 'final', { translated: false })]);
    expect(texts(lay(EMPTY_ROWS, input, 0, TAG))).toEqual(['aaaa', 'bbbb']);
  });

  it('layRows_WhenNoTagGiven_ShouldKeepTheWordOnTheRow', () => {
    const input = feed([line(1, 'aaaa bbbb', 'final', { translated: false })]);
    expect(texts(lay(EMPTY_ROWS, input, 0))).toEqual(['aaaa bbbb']);
  });

  it('layRows_WhenTagFits_ShouldKeepTheWordOnTheRow', () => {
    const input = feed([line(1, 'a b', 'final', { translated: false })]);
    expect(texts(lay(EMPTY_ROWS, input, 0, TAG))).toEqual(['a b']);
  });

  it('layRows_WhenFinalIsTranslated_ShouldReserveNothing', () => {
    const input = feed([line(1, 'aaaa bbbb')]);
    expect(texts(lay(EMPTY_ROWS, input, 0, TAG))).toEqual(['aaaa bbbb']);
  });

  it('layRows_WhenOnlyTheLastWordMayWiden_ShouldNotReserveForEarlierWords', () => {
    // The first word is not last: "aaaa bbbb cc" puts the tag after cc only.
    const input = feed([line(1, 'aaaa bb c', 'final', { translated: false })]);
    expect(texts(lay(EMPTY_ROWS, input, 0, TAG))).toEqual(['aaaa bb', 'c']);
  });

  it('layRows_WhenFinalSettlesOntoPlacedWordsAndTagNoLongerFits_ShouldMoveTheLastWord', () => {
    const first = lay(EMPTY_ROWS, feed([], line(1, 'aaaa bbbb', 'partial')), 0, TAG);
    expect(texts(first)).toEqual(['aaaa bbbb']);
    const next = lay(first, feed([line(1, 'aaaa bbbb', 'final', { translated: false })]), 10, TAG);
    expect(texts(next)).toEqual(['aaaa', 'bbbb']);
    expect(next.rows.flatMap((row) => row.words).every((word) => word.final)).toBe(true);
  });

  it('layRows_WhenHigherRevisionChangesTheLastWordSoTheTagNoLongerFits_ShouldMoveIt', () => {
    const first = lay(EMPTY_ROWS, feed([line(1, 'a b', 'final', { translated: false })]), 0, TAG);
    expect(texts(first)).toEqual(['a b']);
    const next = lay(
      first,
      feed([line(1, 'a bbbb', 'final', { translated: false, revision: 1 })]),
      10,
      TAG,
    );
    expect(texts(next)).toEqual(['a', 'bbbb']);
  });

  it('layRows_WhenAnotherSeqFollowsAnUntranslatedFinalOnTheRow_ShouldCountItsTag', () => {
    // "a not translated" is 16 characters: "bbbb" fits after "a" alone but not after the tag.
    const input = feed([line(1, 'a', 'final', { translated: false }), line(2, 'bbbb', 'final')]);
    expect(texts(lay(EMPTY_ROWS, input, 0, TAG))).toEqual(['a', 'bbbb']);
    expect(texts(lay(EMPTY_ROWS, input, 0))).toEqual(['a bbbb']);
  });

  it('layRows_WhenAHigherRevisionAddsTheTagOnARolledUpRow_ShouldKeepItsPlacement', () => {
    const first = lay(EMPTY_ROWS, feed([line(1, 'aaaa bbbb', 'final')], null), 0, TAG);
    const rolled = lay(
      first,
      feed([line(1, 'aaaa bbbb'), line(2, 'cccccccccccccccc'), line(3, 'dddddddddddddddd')]),
      10,
      TAG,
    );
    const frozen = rolled.rows.find((row) => row.words[0]?.seq === 1);
    expect(frozen?.slot).not.toBe(1);
    const next = lay(
      rolled,
      feed([
        line(1, 'aaaa bbbb', 'final', { revision: 2, translated: false }),
        line(2, 'cccccccccccccccc'),
        line(3, 'dddddddddddddddd'),
      ]),
      20,
      TAG,
    );
    const after = next.rows.find((row) => row.id === frozen?.id);
    expect(after?.words.map((word) => word.text)).toEqual(frozen?.words.map((word) => word.text));
    expect(after?.slot).toBe(frozen?.slot);
    expect(after?.words.every((word) => word.final && !word.translated)).toBe(true);
  });
});
