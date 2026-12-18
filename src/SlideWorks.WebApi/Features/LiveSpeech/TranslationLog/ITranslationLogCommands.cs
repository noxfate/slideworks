namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// Both clears answer with ITranslationLogReader.ListAsync after they commit.
public interface ITranslationLogCommands
{
    // NotFoundException(TranslationLogErrors.NO_LOG) when the talk is not in the log.
    Task<TranslationLogListView> ClearTalkAsync(Guid runId, CancellationToken ct);

    Task<TranslationLogListView> ClearAllAsync(CancellationToken ct);
}
