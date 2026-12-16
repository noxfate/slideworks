import { describe, expect, it } from 'vitest';
import { playbookEditor } from '../../../test-support/fixtures/playbooks';
import {
  draftPartsOf,
  joinedLength,
  movePart,
  partKey,
  partsSignature,
  placePage,
  writeParts,
  type PagePart,
} from './partsModel';

const parts = draftPartsOf(playbookEditor);
const fresh: PagePart = {
  kind: 'page',
  pageId: 'pg_new',
  shortName: 'new',
  name: 'New page',
  owner: null,
  visibility: 'public',
  revision: null,
  length: 100,
  missing: null,
};

describe('partsModel', () => {
  it('writes parts in order, pages by id and the own text without one', () => {
    expect(writeParts(parts)).toEqual([
      { kind: 'page', pageId: 'pg_K3m9QaV2xR8t' },
      { kind: 'page', pageId: 'pg_Rb8vJm4Xt6Ne' },
      { kind: 'prompt' },
      { kind: 'page', pageId: 'pg_Wd5nHc7Pz2Lq' },
    ]);
  });

  it('joins the length from page lengths and the own text, a missing page adding none', () => {
    expect(joinedLength(parts, 'x'.repeat(306))).toBe(360 + 269 + 306);
  });

  it('missing part shows who and when, and Find another replaces it in place', () => {
    const missing = parts.findIndex((part) => part.kind === 'page' && part.missing !== null);
    const next = placePage(parts, { replace: missing }, fresh);
    expect(next.map(partKey)).toEqual(['pg_K3m9QaV2xR8t', 'pg_Rb8vJm4Xt6Ne', 'prompt', 'pg_new']);
  });

  it('adds at the end and never twice', () => {
    const added = placePage(parts, 'add', fresh);
    expect(added.map(partKey).at(-1)).toBe('pg_new');
    expect(placePage(added, 'add', fresh)).toBe(added);
  });

  it('moves a part one place and stays put at the ends', () => {
    expect(movePart(parts, 2, -1).map(partKey)).toEqual([
      'pg_K3m9QaV2xR8t',
      'prompt',
      'pg_Rb8vJm4Xt6Ne',
      'pg_Wd5nHc7Pz2Lq',
    ]);
    expect(movePart(parts, 0, -1)).toBe(parts);
    expect(movePart(parts, 3, 1)).toBe(parts);
  });

  it('tells a changed order from the saved one', () => {
    expect(partsSignature(movePart(parts, 2, -1), 'a')).not.toBe(partsSignature(parts, 'a'));
    expect(partsSignature(parts, 'a')).not.toBe(partsSignature(parts, 'b'));
  });

  it('gives a new playbook with no part rows its own text alone', () => {
    expect(draftPartsOf({ ...playbookEditor, parts: [] })).toEqual([{ kind: 'prompt' }]);
  });
});
