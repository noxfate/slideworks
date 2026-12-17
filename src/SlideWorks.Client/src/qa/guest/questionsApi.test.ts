import { afterEach, describe, expect, it, vi } from 'vitest';
import { getQuestions, postQuestion, putVotes, withdrawQuestion } from './questionsApi';

const reply = (status: number, body?: unknown) =>
  vi.fn<typeof fetch>(
    async () => new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );

afterEach(() => vi.unstubAllGlobals());

describe('questionsApi', () => {
  it('getQuestions_WhenLanguageGiven_ShouldReadPrefixedRoute', async () => {
    const fetchMock = reply(200, {});
    vi.stubGlobal('fetch', fetchMock);

    await getQuestions('482913', 'th');

    expect(String(fetchMock.mock.calls[0][0])).toBe('/th/api/join/482913/questions');
  });

  it('getQuestions_WhenYue_ShouldKeepYueSegment', async () => {
    const fetchMock = reply(200, {});
    vi.stubGlobal('fetch', fetchMock);

    await getQuestions('482913', 'yue');

    expect(String(fetchMock.mock.calls[0][0])).toBe('/yue/api/join/482913/questions');
  });

  it('postQuestion_WhenHantGiven_ShouldLowerCaseSegment', async () => {
    const fetchMock = reply(409, { error: 'questions_closed' });
    vi.stubGlobal('fetch', fetchMock);

    await postQuestion('482913', { text: 'Why?', name: null }, 'zh-Hant');

    expect(fetchMock.mock.calls[0][0]).toBe('/zh-hant/api/join/482913/questions');
  });

  it('putVotes_WhenLanguageGiven_ShouldUsePrefixedRoute', async () => {
    const fetchMock = reply(200, { picks: [], revision: 1 });
    vi.stubGlobal('fetch', fetchMock);

    await putVotes('482913', { round: 'r', picks: [], revision: 0 }, 'ja');

    expect(fetchMock.mock.calls[0][0]).toBe('/ja/api/join/482913/questions/votes');
  });

  it('withdrawQuestion_When204_ShouldBeWithdrawnOnUnprefixedRoute', async () => {
    const fetchMock = reply(204);
    vi.stubGlobal('fetch', fetchMock);

    const outcome = await withdrawQuestion('482913', 4);

    expect(outcome).toEqual({ type: 'withdrawn' });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/join/482913/questions/4');
    expect(fetchMock.mock.calls[0][1]).toEqual(expect.objectContaining({ method: 'DELETE' }));
  });

  it.each([
    [404, 'no_question'],
    [409, 'answered'],
    [409, 'on_screen'],
  ] as const)('withdrawQuestion_When%i%s_ShouldBeRefused', async (status, error) => {
    vi.stubGlobal('fetch', reply(status, { error }));

    expect(await withdrawQuestion('482913', 4)).toEqual({ type: 'refused', error });
  });

  it('withdrawQuestion_WhenNoSession_ShouldThrow', async () => {
    vi.stubGlobal('fetch', reply(404, { error: 'no_session' }));

    await expect(withdrawQuestion('482913', 4)).rejects.toMatchObject({ status: 404 });
  });
});
