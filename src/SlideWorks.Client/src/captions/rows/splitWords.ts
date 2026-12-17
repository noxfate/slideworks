// Splits a caption line into the words a row lays out (C1). Punctuation stays with its word; Thai, which has no spaces,
// is cut by the browser's word segmenter.

export type SplitWord = { text: string; space: boolean };

const segmenters = new Map<string, Intl.Segmenter>();

// Made on first use, not at import: a browser without Intl.Segmenter must still load this module. null when there is none
// (or the language tag is not one it accepts).
function segmenter(lang: string): Intl.Segmenter | null {
  if (typeof Intl === 'undefined' || typeof Intl.Segmenter !== 'function') return null;
  const held = segmenters.get(lang);
  if (held) return held;
  try {
    const made = new Intl.Segmenter(lang, { granularity: 'word' });
    segmenters.set(lang, made);
    return made;
  } catch {
    return null;
  }
}

function splitOnWhitespace(text: string): SplitWord[] {
  const words: SplitWord[] = [];
  for (const match of text.matchAll(/(\s*)(\S+)/g))
    words.push({ text: match[2], space: match[1].length > 0 });
  return words;
}

export function splitWords(text: string, lang: string): SplitWord[] {
  const segments = segmenter(lang);
  if (!segments) return splitOnWhitespace(text);
  const words: SplitWord[] = [];
  // Punctuation that comes first (an opening quote) waits here for the word after it.
  let prefix: SplitWord | null = null;
  let spaceBefore = false;
  for (const { segment, isWordLike } of segments.segment(text)) {
    if (!isWordLike && /^\s+$/.test(segment)) {
      if (prefix) {
        words.push(prefix);
        prefix = null;
      }
      spaceBefore = true;
    } else if (isWordLike) {
      words.push({
        text: (prefix?.text ?? '') + segment,
        space: prefix ? prefix.space : spaceBefore,
      });
      prefix = null;
      spaceBefore = false;
    } else if (words.length > 0 && !spaceBefore && !prefix) {
      words[words.length - 1].text += segment;
    } else if (prefix) {
      prefix.text += segment;
    } else {
      prefix = { text: segment, space: spaceBefore };
      spaceBefore = false;
    }
  }
  if (prefix) words.push(prefix);
  return words;
}
