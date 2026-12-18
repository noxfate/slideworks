using SlideWorks.Core.TranslationEngine;

namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// What one audience language was sent for a line. Text is null once an admin cleared it. Model is null when the line went out as heard.
public sealed record TranslationLogDelivery(string Lang, string? Text, TranslationOutcome Outcome, string? Model, int TranslateMs, int SendMs);
