using SlideWorks.Core.TranslationEngine;

namespace SlideWorks.WebApi.Tests.Support;

// One delivery of a seeded caption line (SW-1462 C1). ModelId is TranslateModelId; Text is the text that language was sent.
public sealed record SeedDelivery(string Lang, string? Text, TranslationOutcome Outcome, string? ModelId, int TranslateMs, int SendMs);
