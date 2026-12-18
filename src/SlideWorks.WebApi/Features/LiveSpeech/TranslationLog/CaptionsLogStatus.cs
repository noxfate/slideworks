namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// GET /api/decks/{id}/captions/log (C3): whether this server is logging, so the speaker's phone can say so.
public sealed record CaptionsLogStatus(bool Logging);
