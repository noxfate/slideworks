import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useAppLanguage } from '../../i18n/AppLanguage';
import { FixedAppLanguage } from '../../test-support/FixedAppLanguage';
import { LISTEN_OFF, ListenContext } from './useListen';
import { ListeningRail } from './ListeningRail';
import { LISTEN_TEST_IDS as IDS } from './testIds';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function SwitchToJapanese() {
  const { setLanguage } = useAppLanguage();
  return <button data-testid="to-ja" onClick={() => setLanguage('ja')} />;
}

describe('ListeningRail', () => {
  it('ListeningRail_WhenAppLanguageChanges_ShouldKeepPlaying', () => {
    const listening = { ...LISTEN_OFF, shown: true, status: 'listening', language: 'th' } as const;
    act(() =>
      root.render(
        <FixedAppLanguage language="en">
          <ListenContext value={listening}>
            <SwitchToJapanese />
            <ListeningRail />
          </ListenContext>
        </FixedAppLanguage>,
      ),
    );
    const rail = () => container.querySelector(`[data-testid="${IDS.rail}"]`);
    expect(rail()?.getAttribute('aria-label')).toBe('Listening in Thai');

    act(() => container.querySelector<HTMLButtonElement>('[data-testid="to-ja"]')?.click());

    expect(rail()?.getAttribute('aria-label')).toContain('タイ語');
    expect(rail()?.getAttribute('data-tone')).toBe('listening');
  });
});
