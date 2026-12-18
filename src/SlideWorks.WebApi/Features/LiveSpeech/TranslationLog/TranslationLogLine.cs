using SlideWorks.WebApi.Features.TranslationEngine;

namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// One logged final line: what the phone heard, the text it went out with, a late revision, and the deliveries in language order.
public sealed record TranslationLogLine(
    int Seq,
    string At,
    int Slide,
    string HeardLang,
    string? Heard,
    string? Cleaned,
    string? Revised,
    CleanupOutcome? CleanupOutcome,
    IReadOnlyList<TranslationLogDelivery> Deliveries);
