import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GuestLanguageContext } from '../../guest/language/GuestLanguageContext';
import { pollActivity } from '../../test-support/fixtures/pollStates';
import { OpenAnswerCard } from './OpenAnswerCard';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const CODE = '482913';
let host: HTMLElement;
let root: Root;
const paths: string[] = [];

beforeEach(() => {
  paths.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) => {
      paths.push(path);
      return new Response(JSON.stringify({ picks: [], revision: 1 }), { status: 200 });
    }),
  );
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

async function sendAnswer(language: string | null) {
  const activity = pollActivity('open', { answers: 'text' });
  await act(async () =>
    root.render(
      createElement(
        GuestLanguageContext,
        { value: language },
        createElement(OpenAnswerCard, { activity, presenter: 'Sam', code: CODE }),
      ),
    ),
  );
  const box = host.querySelector<HTMLTextAreaElement>('[data-testid="poll-open-text"]')!;
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    set.call(box, 'hello');
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () =>
    host.querySelector<HTMLButtonElement>('[data-testid="poll-open-send"]')!.click(),
  );
}

describe('OpenAnswerCard', () => {
  it('OpenAnswerCard_WhenTheReaderHasALanguage_ShouldPutOnThePrefixedRoute', async () => {
    await sendAnswer('th');
    expect(paths).toEqual([`/th/api/join/${CODE}/poll/answer`]);
  });

  it('OpenAnswerCard_WhenTheReaderHasNoLanguage_ShouldPutOnTheUnprefixedRoute', async () => {
    await sendAnswer(null);
    expect(paths).toEqual([`/api/join/${CODE}/poll/answer`]);
  });
});
