import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useTranslation } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FixedAppLanguage } from '../test-support/FixedAppLanguage';
import { ScreenLanguage } from './ScreenLanguage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Reads the instance's language: the catalogue files are empty, so no text tells the languages apart.
function Reads() {
  const { i18n } = useTranslation('app');
  return <p>{i18n.language}</p>;
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
});

describe('ScreenLanguage', () => {
  it('ScreenLanguage_WhenAppReadsTh_ShouldKeepItsFixedLanguage', () => {
    act(() =>
      root.render(
        <FixedAppLanguage language="th">
          <ScreenLanguage language="ja">
            <Reads />
          </ScreenLanguage>
        </FixedAppLanguage>,
      ),
    );
    expect(container.textContent).toBe('ja');
  });

  it('ScreenLanguage_WhenYue_ShouldReadZhHant', () => {
    act(() =>
      root.render(
        <ScreenLanguage language="yue">
          <Reads />
        </ScreenLanguage>,
      ),
    );
    expect(container.textContent).toBe('zh-Hant');
  });

  it('ScreenLanguage_WhenNull_ShouldReadEnglish', () => {
    act(() =>
      root.render(
        <ScreenLanguage language={null}>
          <Reads />
        </ScreenLanguage>,
      ),
    );
    expect(container.textContent).toBe('en');
  });
});
