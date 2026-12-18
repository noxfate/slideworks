namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// One talk's log (C4): the logged, uncleared lines in Seq order, and the run's delivery languages in ordinal order.
public sealed record TranslationLogTalkView(
    string RunId,
    string DeckId,
    string DeckTitle,
    string Started,
    IReadOnlyList<string> Languages,
    IReadOnlyList<TranslationLogLine> Lines);
