import { describe, expect, it } from 'vitest';
import { askLanguageNote } from './askLanguageNote';

describe('askLanguageNote', () => {
  it('askLanguageNote_WhenReaderReadsSpeakerLanguage_ShouldBeSame', () => {
    expect(askLanguageNote('th', 'th')).toBe('same');
  });

  it('askLanguageNote_WhenLanguagesDiffer_ShouldBeOther', () => {
    expect(askLanguageNote('en', 'ja')).toBe('other');
  });

  it('askLanguageNote_WhenYueReaderAndZhHantSpeaker_ShouldBeOther', () => {
    expect(askLanguageNote('yue', 'zh-Hant')).toBe('other');
  });
});
