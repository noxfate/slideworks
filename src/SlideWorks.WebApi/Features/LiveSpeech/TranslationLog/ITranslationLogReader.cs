namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

public interface ITranslationLogReader
{
    Task<TranslationLogListView> ListAsync(CancellationToken ct);

    // NotFoundException(TranslationLogErrors.NO_LOG) when the talk has no logged lines.
    Task<TranslationLogTalkView> TalkAsync(Guid runId, CancellationToken ct);

    // RefusalException 400 format_unknown first, then NotFoundException as TalkAsync.
    Task<TranslationLogFile> ExportAsync(Guid runId, string? format, CancellationToken ct);
}
