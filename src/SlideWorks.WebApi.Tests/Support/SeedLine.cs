using SlideWorks.WebApi.Features.TranslationEngine;

namespace SlideWorks.WebApi.Tests.Support;

// One caption line for TranslationLogRowSeed (SW-1462 C1). Heard is the line's Text column; Cleaned and Revised are
// CleanedText and RevisedText. Deliveries are the line's CaptionDeliveries rows, in order.
public sealed record SeedLine(
    int Seq,
    string HeardLang,
    int Slide,
    DateTimeOffset ReceivedAt,
    bool Logged,
    string? Heard,
    string? Cleaned = null,
    string? Revised = null,
    CleanupOutcome? CleanupOutcome = null,
    string? CleanupModelId = null,
    DateTimeOffset? LogClearedAt = null,
    IReadOnlyList<SeedDelivery>? Deliveries = null);
