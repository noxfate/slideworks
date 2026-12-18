using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.LiveSpeech.Data;

namespace SlideWorks.WebApi.Tests.Support;

// Writes caption lines and their deliveries straight to the database, for the translation log's tests only (SW-1462 C1).
// It is the one place a test writes log rows, so a reader or clear task can test against rows no writer has made yet.
// Every column is the seed line's as given; SttModelId is "seed-stt" and HeardAtMs, SttMs, Confidence and CleanupMs are 0.
// The deck must already exist (seed it through the public routes). Answers the line ids in lines order.
public static class TranslationLogRowSeed
{
    public const string STT_MODEL_ID = "seed-stt";

    public static async Task<IReadOnlyList<Guid>> SeedRunAsync(IServiceProvider services, string deckId, Guid runId, IReadOnlyList<SeedLine> lines)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var ids = new List<Guid>(lines.Count);
        foreach (var line in lines)
        {
            var lineId = Guid.NewGuid();
            ids.Add(lineId);
            db.CaptionLines.Add(new CaptionLineRow
            {
                Id = lineId,
                DeckId = deckId,
                RunId = runId,
                Seq = line.Seq,
                Lang = line.HeardLang,
                Slide = line.Slide,
                ReceivedAt = line.ReceivedAt,
                HeardAtMs = 0,
                SttMs = 0,
                SttModelId = STT_MODEL_ID,
                Confidence = 0,
                Text = line.Heard,
                CleanupOutcome = line.CleanupOutcome,
                CleanupModelId = line.CleanupModelId,
                CleanupMs = 0,
                Logged = line.Logged,
                CleanedText = line.Cleaned,
                RevisedText = line.Revised,
                LogClearedAt = line.LogClearedAt,
            });
            foreach (var delivery in line.Deliveries ?? [])
            {
                db.CaptionDeliveries.Add(new CaptionDeliveryRow
                {
                    Id = Guid.NewGuid(),
                    LineId = lineId,
                    Lang = delivery.Lang,
                    Outcome = delivery.Outcome,
                    TranslateModelId = delivery.ModelId,
                    TranslateMs = delivery.TranslateMs,
                    SendMs = delivery.SendMs,
                    Text = delivery.Text,
                });
            }
        }
        await db.SaveChangesAsync();
        return ids;
    }
}
