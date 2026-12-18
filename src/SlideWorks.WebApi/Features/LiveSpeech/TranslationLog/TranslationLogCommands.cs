using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Infrastructure;

namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// Clears the translation log (SW-1462 C1, D11): in one transaction, the heard, cleaned and revised text of the logged lines
// and their deliveries' text become null and LogClearedAt is stamped (all writes in one transaction). Rows, timings and models stay. The lines are picked
// first, so a logged line stored while a clear runs is left alone. Nothing here logs caption text.
[RegisterPerRequest(For = typeof(ITranslationLogCommands))]
public class TranslationLogCommands(AppDbContext db, ITranslationLogReader reader, TimeProvider clock) : ITranslationLogCommands
{
    private const int CHUNK = 500;

    public async Task<TranslationLogListView> ClearTalkAsync(Guid runId, CancellationToken ct)
    {
        await ClearAsync(runId, ct);
        return await reader.ListAsync(ct);
    }

    public async Task<TranslationLogListView> ClearAllAsync(CancellationToken ct)
    {
        await ClearAsync(null, ct);
        return await reader.ListAsync(ct);
    }

    // A run id clears that talk and throws NotFound when it has no line in the log; null clears every talk.
    private async Task ClearAsync(Guid? runId, CancellationToken ct)
    {
        var inLog = db.CaptionLines.Where(l => l.Logged && l.LogClearedAt == null && (runId == null || l.RunId == runId));
        var lineIds = await inLog.Select(l => l.Id).ToListAsync(ct);
        if (runId is not null && lineIds.Count == 0)
        {
            throw new NotFoundException(TranslationLogErrors.NO_LOG);
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var now = clock.GetUtcNow();
        var cleared = 0;
        foreach (var ids in lineIds.Chunk(CHUNK))
        {
            await db.CaptionDeliveries.Where(d => ids.Contains(d.LineId))
                .ExecuteUpdateAsync(s => s.SetProperty(d => d.Text, (string?)null), ct);
            // Still filtered by LogClearedAt, so a talk another clear got to first counts as nothing cleared (404 for the loser).
            cleared += await db.CaptionLines.Where(l => ids.Contains(l.Id) && l.Logged && l.LogClearedAt == null)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(l => l.Text, (string?)null)
                    .SetProperty(l => l.CleanedText, (string?)null)
                    .SetProperty(l => l.RevisedText, (string?)null)
                    .SetProperty(l => l.LogClearedAt, now), ct);
        }

        if (runId is not null && cleared == 0)
        {
            throw new NotFoundException(TranslationLogErrors.NO_LOG);
        }

        await transaction.CommitAsync(ct);
    }
}
