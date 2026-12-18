using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Tests.Decks;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.LiveSpeech;

// TranslationLogRowSeed (SW-1462 C1) stores every column it is given, read back through AppDbContext, so the log's reader
// and clear tests can trust the rows they seed.
[TestFixture]
public class TranslationLogRowSeedTests : ApiTestFixture
{
    [Test]
    public async Task TranslationLogRowSeed_WhenSeeded_ShouldStoreEveryColumn()
    {
        var deck = await NewDeckAsync();
        var run = Guid.NewGuid();
        var at = Clock.GetUtcNow();
        var cleared = at.AddMinutes(5);
        SeedLine[] lines =
        [
            new(1, "en", 2, at, Logged: true, Heard: "Ship smaller slices.", Cleaned: "Ship smaller slices.", Revised: "Ship small slices.",
                CleanupOutcome: CleanupOutcome.Cleaned, CleanupModelId: "cleanup-model",
                Deliveries: [new SeedDelivery("th", "ส่งชิ้นเล็กลง", TranslationOutcome.Translated, "hy-mt2-1.8b", 412, 3),
                             new SeedDelivery("ja", null, TranslationOutcome.Unreachable, null, 0, 5)]),
            new(2, "en", 3, at.AddSeconds(4), Logged: false, Heard: null, LogClearedAt: cleared),
        ];

        var ids = await TranslationLogRowSeed.SeedRunAsync(Factory.Services, deck, run, lines);

        ids.Count.ShouldBe(2);
        await using var scope = Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var first = await db.CaptionLines.AsNoTracking().SingleAsync(line => line.Id == ids[0]);
        (first.DeckId, first.RunId, first.Seq, first.Lang, first.Slide, first.ReceivedAt).ShouldBe((deck, run, 1, "en", 2, at));
        (first.Logged, first.Text, first.CleanedText, first.RevisedText, first.LogClearedAt)
            .ShouldBe((true, "Ship smaller slices.", "Ship smaller slices.", "Ship small slices.", (DateTimeOffset?)null));
        (first.CleanupOutcome, first.CleanupModelId).ShouldBe((CleanupOutcome.Cleaned, "cleanup-model"));
        (first.SttModelId, first.HeardAtMs, first.SttMs, first.Confidence, first.CleanupMs).ShouldBe(("seed-stt", 0L, 0, 0d, 0));
        var second = await db.CaptionLines.AsNoTracking().SingleAsync(line => line.Id == ids[1]);
        (second.Seq, second.Slide, second.ReceivedAt, second.Logged, second.Text, second.CleanedText, second.RevisedText)
            .ShouldBe((2, 3, at.AddSeconds(4), false, (string?)null, (string?)null, (string?)null));
        (second.CleanupOutcome, second.LogClearedAt).ShouldBe(((CleanupOutcome?)null, cleared));
        var deliveries = await db.CaptionDeliveries.AsNoTracking().Where(delivery => ids.Contains(delivery.LineId)).ToListAsync();
        deliveries.Select(d => (d.LineId, d.Lang, d.Text, d.Outcome, d.TranslateModelId, d.TranslateMs, d.SendMs)).OrderBy(d => d.Lang, StringComparer.Ordinal).ShouldBe(
        [
            (ids[0], "ja", (string?)null, TranslationOutcome.Unreachable, (string?)null, 0, 5),
            (ids[0], "th", "ส่งชิ้นเล็กลง", TranslationOutcome.Translated, "hy-mt2-1.8b", 412, 3),
        ]);
    }

    private async Task<string> NewDeckAsync()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        return await DeckSeed.CreateDeckAsync(agent);
    }
}
