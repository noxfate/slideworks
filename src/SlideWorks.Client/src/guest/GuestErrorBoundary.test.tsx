import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GuestErrorBoundary } from './GuestErrorBoundary';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Throws(): never {
  throw new Error('The audience hook threw.');
}

let root: Root;
let container: HTMLElement;

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  container = document.createElement('div');
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.restoreAllMocks();
});

describe('GuestErrorBoundary', () => {
  it('GuestErrorBoundary_WhenChildThrows_ShouldWordItsScreenThroughT', async () => {
    await act(async () =>
      root.render(
        <GuestErrorBoundary onRetry={() => Promise.resolve('done')}>
          <Throws />
        </GuestErrorBoundary>,
      ),
    );

    expect(container.querySelector('h1')?.textContent).toBe("Couldn't join the talk");
    expect(container.querySelector('[role="alert"] p')?.textContent).toBe(
      'Something went wrong on our side. Try again in a moment.',
    );
  });
});
