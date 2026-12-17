// Whether the guest reads questions in the language the speaker does (D6): catalogue codes compared exactly, so a
// Cantonese reader (`yue`) and a `zh-Hant` speaker are different languages.
export function askLanguageNote(reader: string, speaker: string): 'same' | 'other' {
  return reader === speaker ? 'same' : 'other';
}
