namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// GET /api/admin/translation-log (C4): whether the switch is on, and the newest 100 talks in the log.
public sealed record TranslationLogListView(bool On, IReadOnlyList<TranslationLogTalkRow> Talks);
