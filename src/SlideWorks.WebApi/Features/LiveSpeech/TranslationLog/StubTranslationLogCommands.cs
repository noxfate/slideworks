using Agoda.IoC.Core;

namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// TODO: replace with clears that null the text on CaptionLines and CaptionDeliveries; this clears nothing and answers the list.
[RegisterPerRequest(For = typeof(ITranslationLogCommands))]
public class StubTranslationLogCommands(ITranslationLogReader reader) : ITranslationLogCommands
{
    public async Task<TranslationLogListView> ClearTalkAsync(Guid runId, CancellationToken ct)
    {
        await reader.TalkAsync(runId, ct);
        return await reader.ListAsync(ct);
    }

    public Task<TranslationLogListView> ClearAllAsync(CancellationToken ct) => reader.ListAsync(ct);
}
