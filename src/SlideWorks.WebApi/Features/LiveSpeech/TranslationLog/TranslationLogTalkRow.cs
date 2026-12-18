namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// One talk in the list: Languages are the heard languages first, then the delivery languages; Lines counts the logged, uncleared lines.
public sealed record TranslationLogTalkRow(string RunId, string DeckId, string DeckTitle, string Started, IReadOnlyList<string> Languages, int Lines);
