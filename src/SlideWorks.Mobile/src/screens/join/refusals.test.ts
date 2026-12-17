import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { JOIN_REFUSALS, NO_SESSION_LEAD, REFUSAL_ADVICE, spacedCode } from './refusals';

// The web's join keypad, whose words the app's refusals copy (K7).
const webSource = readFileSync(
  resolve(__dirname, '../../../../SlideWorks.Client/src/guest/JoinCodePage.tsx'),
  'utf8',
);

// The advice as a quoted string literal, whether it sits in a map entry or inside a t('…') call.
function hasQuotedAdvice(source: string, advice: string): boolean {
  return source.includes(`'${advice}'`);
}

describe('join refusals', () => {
  it("say the web's words", () => {
    for (const refusal of JOIN_REFUSALS) {
      expect(hasQuotedAdvice(webSource, REFUSAL_ADVICE[refusal])).toBe(true);
    }
    expect(webSource).toContain(`${NO_SESSION_LEAD}<b>`);
  });

  it('refusals_WhenWebAdviceIsWrappedInT_ShouldStillMatch', () => {
    const wrapped = JOIN_REFUSALS.map(
      (refusal) => `${refusal}: t('${REFUSAL_ADVICE[refusal]}'),`,
    ).join('\n');
    for (const refusal of JOIN_REFUSALS) {
      expect(hasQuotedAdvice(wrapped, REFUSAL_ADVICE[refusal])).toBe(true);
    }
    expect(hasQuotedAdvice(wrapped, 'Some other advice')).toBe(false);
  });

  it('space the code like the web', () => {
    expect(spacedCode('123456')).toBe('123 456');
    expect(webSource).toContain('`${code.slice(0, 3)} ${code.slice(3)}`');
  });
});
