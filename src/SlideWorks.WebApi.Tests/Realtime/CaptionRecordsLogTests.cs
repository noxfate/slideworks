using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.LiveSpeech.Data;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Realtime.Captions;
using SlideWorks.WebApi.Tests.Decks;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Realtime;

// The translation log's writes in the caption records (SW-1462 C1, C1b, D9). LineAsync stamps Logged from the switch Ada turns
// on and off through PUT /api/admin/translations/log; the cleaned, revised and delivery text follow the line's Logged flag, not
// the switch. The switch is one row per database, so each test sets the state it starts from.
[TestFixture]
[CancelAfter(60000)]
public class CaptionRecordsLogTests : ApiTestFixture
{
    // Thai next to Latin, so a lossy encoding or a trimmed column shows.
    private const string HEARD = "สวัสดีครับ, slice the action first.";
    private const string CLEANED = "สวัสดีครับ Slice the action first.";
    private const string REVISED = "สวัสดีครับ. Slice the action first!";
    private const string DELIVERED = "แบ่งงานก่อน";

    [Test]
    public async Task LineAsync_WhenLogOnAndKeepTranscriptOff_ShouldStoreHeardTextAndLogged()
    {
        await SetLogAsync(true);
        var deck = await NewDeckAsync();

        var id = await Records.LineAsync(deck, Segment(1), Room(Guid.NewGuid(), false), Clock.GetUtcNow(), CancellationToken.None);

        var row = await ReadLineAsync(id);
        (row.Logged, row.Text).ShouldBe((true, HEARD));
    }

    [Test]
    public async Task LineAsync_WhenLogOffAndKeepTranscriptOff_ShouldStoreNoText()
    {
        await SetLogAsync(false);
        var deck = await NewDeckAsync();

        var id = await Records.LineAsync(deck, Segment(1), Room(Guid.NewGuid(), false), Clock.GetUtcNow(), CancellationToken.None);

        var row = await ReadLineAsync(id);
        (row.Logged, row.Text, row.CleanedText, row.RevisedText, row.LogClearedAt).ShouldBe((false, (string?)null, (string?)null, (string?)null, (DateTimeOffset?)null));
    }

    [Test]
    public async Task LineAsync_WhenLogOffAndKeepTranscriptOn_ShouldStoreTextNotLogged()
    {
        await SetLogAsync(false);
        var deck = await NewDeckAsync();

        var id = await Records.LineAsync(deck, Segment(1), Room(Guid.NewGuid(), true), Clock.GetUtcNow(), CancellationToken.None);

        var row = await ReadLineAsync(id);
        (row.Logged, row.Text).ShouldBe((false, HEARD));
    }

    [Test]
    public async Task LineAsync_WhenSwitchTurnsOnMidRun_ShouldLogOnlyLaterLines()
    {
        await SetLogAsync(false);
        var deck = await NewDeckAsync();
        var room = Room(Guid.NewGuid(), false);
        var before = await Records.LineAsync(deck, Segment(1), room, Clock.GetUtcNow(), CancellationToken.None);

        await SetLogAsync(true);
        var after = await Records.LineAsync(deck, Segment(2), room, Clock.GetUtcNow(), CancellationToken.None);

        var first = await ReadLineAsync(before);
        var second = await ReadLineAsync(after);
        (first.Logged, first.Text).ShouldBe((false, (string?)null));
        (second.Logged, second.Text).ShouldBe((true, HEARD));
    }

    [Test]
    public async Task SentAsync_WhenLineLogged_ShouldStoreCleanedText()
    {
        await SetLogAsync(true);
        var id = await NewLineAsync();

        await Records.SentAsync(id, CLEANED, CancellationToken.None);

        var row = await ReadLineAsync(id);
        (row.CleanedText, row.RevisedText, row.Text).ShouldBe((CLEANED, (string?)null, HEARD));
    }

    [Test]
    public async Task SentAsync_WhenLineNotLogged_ShouldStoreNothing()
    {
        await SetLogAsync(false);
        var id = await NewLineAsync(keepTranscript: true);

        await Records.SentAsync(id, CLEANED, CancellationToken.None);
        await Records.RevisedAsync(id, REVISED, CancellationToken.None);

        var row = await ReadLineAsync(id);
        (row.CleanedText, row.RevisedText, row.Text).ShouldBe(((string?)null, (string?)null, HEARD));
    }

    [Test]
    public async Task SentAsync_WhenLineLogCleared_ShouldStoreNothing()
    {
        await SetLogAsync(true);
        var deck = await NewDeckAsync();
        var run = Guid.NewGuid();
        var ids = await TranslationLogRowSeed.SeedRunAsync(Factory.Services, deck, run,
            [new SeedLine(1, "th", 1, Clock.GetUtcNow(), Logged: true, Heard: null, LogClearedAt: Clock.GetUtcNow())]);

        await Records.SentAsync(ids[0], CLEANED, CancellationToken.None);
        await Records.RevisedAsync(ids[0], REVISED, CancellationToken.None);
        await Records.DeliveryAsync(ids[0], "en", TranslationOutcome.Translated, "gemma", 120, 8, DELIVERED, CancellationToken.None);

        var row = await ReadLineAsync(ids[0]);
        (row.CleanedText, row.RevisedText).ShouldBe(((string?)null, (string?)null));
        (await ReadDeliveriesAsync(ids[0])).ShouldHaveSingleItem().Text.ShouldBeNull();
    }

    [Test]
    public async Task RevisedAsync_WhenLineLogged_ShouldStoreRevisedText()
    {
        await SetLogAsync(true);
        var id = await NewLineAsync();
        await Records.SentAsync(id, CLEANED, CancellationToken.None);

        await Records.RevisedAsync(id, REVISED, CancellationToken.None);

        var row = await ReadLineAsync(id);
        (row.CleanedText, row.RevisedText).ShouldBe((CLEANED, REVISED));
    }

    [Test]
    public async Task DeliveryAsync_WhenLineLogged_ShouldStoreText()
    {
        await SetLogAsync(true);
        var id = await NewLineAsync();

        await Records.DeliveryAsync(id, "th", TranslationOutcome.Translated, "gemma", 120, 8, DELIVERED, CancellationToken.None);
        await Records.DeliveryAsync(id, "en", TranslationOutcome.NotSupported, null, 0, 5, CLEANED, CancellationToken.None);

        var rows = await ReadDeliveriesAsync(id);
        rows.OrderBy(d => d.Lang, StringComparer.Ordinal).Select(d => (d.Lang, d.Outcome, d.Text))
            .ShouldBe([("en", TranslationOutcome.NotSupported, CLEANED), ("th", TranslationOutcome.Translated, DELIVERED)]);
    }

    [Test]
    public async Task DeliveryAsync_WhenLineNotLogged_ShouldStoreNoText()
    {
        await SetLogAsync(false);
        var id = await NewLineAsync(keepTranscript: true);

        await Records.DeliveryAsync(id, "th", TranslationOutcome.Translated, "gemma", 120, 8, DELIVERED, CancellationToken.None);

        var row = (await ReadDeliveriesAsync(id)).ShouldHaveSingleItem();
        (row.Lang, row.Outcome, row.TranslateModelId, row.TranslateMs, row.SendMs, row.Text).ShouldBe(("th", TranslationOutcome.Translated, "gemma", 120, 8, (string?)null));
    }

    [Test]
    public async Task DeliveryAsync_WhenSwitchTurnedOffAfterLine_ShouldFollowTheLineNotTheSwitch()
    {
        await SetLogAsync(true);
        var logged = await NewLineAsync();
        await SetLogAsync(false);
        var notLogged = await NewLineAsync();
        await SetLogAsync(true);

        await Records.SentAsync(notLogged, CLEANED, CancellationToken.None);
        await Records.DeliveryAsync(notLogged, "th", TranslationOutcome.Translated, "gemma", 120, 8, DELIVERED, CancellationToken.None);
        await SetLogAsync(false);
        await Records.SentAsync(logged, CLEANED, CancellationToken.None);
        await Records.RevisedAsync(logged, REVISED, CancellationToken.None);
        await Records.DeliveryAsync(logged, "th", TranslationOutcome.Translated, "gemma", 120, 8, DELIVERED, CancellationToken.None);

        var loggedRow = await ReadLineAsync(logged);
        (loggedRow.CleanedText, loggedRow.RevisedText).ShouldBe((CLEANED, REVISED));
        (await ReadDeliveriesAsync(logged)).ShouldHaveSingleItem().Text.ShouldBe(DELIVERED);
        (await ReadLineAsync(notLogged)).CleanedText.ShouldBeNull();
        (await ReadDeliveriesAsync(notLogged)).ShouldHaveSingleItem().Text.ShouldBeNull();
    }

    [Test]
    public async Task Records_WhenLineIdIsEmpty_ShouldSkipEveryTextCallWithoutThrowing()
    {
        await SetLogAsync(true);

        await Should.NotThrowAsync(async () => await Records.SentAsync(Guid.Empty, CLEANED, CancellationToken.None));
        await Should.NotThrowAsync(async () => await Records.RevisedAsync(Guid.Empty, REVISED, CancellationToken.None));
        await Should.NotThrowAsync(async () => await Records.DeliveryAsync(Guid.Empty, "th", TranslationOutcome.Translated, "gemma", 1, 1, DELIVERED, CancellationToken.None));

        (await ReadDeliveriesAsync(Guid.Empty)).ShouldBeEmpty();
    }

    [Test]
    public async Task DeliveryAsync_WhenLineDoesNotExist_ShouldLogTheIdAndSwallow()
    {
        await SetLogAsync(true);
        var log = new CollectedLogger<CaptionRecords>();
        var records = new CaptionRecords(Factory.Services.GetRequiredService<IServiceScopeFactory>(), log);
        var missing = Guid.NewGuid();

        await Should.NotThrowAsync(async () => await records.DeliveryAsync(missing, "th", TranslationOutcome.Translated, "gemma", 1, 1, DELIVERED, CancellationToken.None));

        log.Messages.Items.ShouldContain(m => m.StartsWith($"Caption delivery not stored for line {missing}, lang th", StringComparison.Ordinal));
        (await ReadDeliveriesAsync(missing)).ShouldBeEmpty();
    }

    [Test]
    public async Task Records_WhenLogOn_ShouldNeverLogCaptionText()
    {
        await SetLogAsync(true);
        var log = new CollectedLogger<CaptionRecords>();
        var records = new CaptionRecords(Factory.Services.GetRequiredService<IServiceScopeFactory>(), log);
        var deck = await NewDeckAsync();
        var room = Room(Guid.NewGuid(), true);
        var id = await records.LineAsync(deck, Segment(1), room, Clock.GetUtcNow(), CancellationToken.None);
        using var cancelled = new CancellationTokenSource();
        await cancelled.CancelAsync();

        // Each call is made to fail: a second line with the same run and seq breaks the unique index, a cancelled store
        // stops the text updates, and a delivery for a line that doesn't exist finds no row.
        var duplicate = await records.LineAsync(deck, Segment(1), room, Clock.GetUtcNow(), CancellationToken.None);
        await records.SentAsync(id, CLEANED, cancelled.Token);
        await records.RevisedAsync(id, REVISED, cancelled.Token);
        await records.DeliveryAsync(Guid.NewGuid(), "th", TranslationOutcome.Translated, "gemma", 1, 1, DELIVERED, CancellationToken.None);

        duplicate.ShouldBe(Guid.Empty);
        var messages = log.Messages.Items;
        messages.Count.ShouldBe(4);
        messages.ShouldAllBe(m => !m.Contains("สวัสดี") && !m.Contains("slice the action", StringComparison.OrdinalIgnoreCase) && !m.Contains(DELIVERED));
    }

    private ICaptionRecords Records => Factory.Services.GetRequiredService<ICaptionRecords>();

    private async Task SetLogAsync(bool on)
    {
        using var ada = ClientFor(TestUser.Ada);
        (await ada.PutAsJsonAsync("/api/admin/translations/log", new { on })).EnsureSuccessStatusCode();
        await using var scope = Factory.Services.CreateAsyncScope();
        (await scope.ServiceProvider.GetRequiredService<ITranslationLogSwitch>().IsOnAsync(CancellationToken.None)).ShouldBe(on);
    }

    private async Task<string> NewDeckAsync()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        return await DeckSeed.CreateDeckAsync(agent);
    }

    private async Task<Guid> NewLineAsync(bool keepTranscript = false)
    {
        var deck = await NewDeckAsync();
        var id = await Records.LineAsync(deck, Segment(1), Room(Guid.NewGuid(), keepTranscript), Clock.GetUtcNow(), CancellationToken.None);
        id.ShouldNotBe(Guid.Empty);
        return id;
    }

    private async Task<CaptionLineRow> ReadLineAsync(Guid id)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().CaptionLines.AsNoTracking().SingleAsync(l => l.Id == id);
    }

    private async Task<List<CaptionDeliveryRow>> ReadDeliveriesAsync(Guid lineId)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().CaptionDeliveries.AsNoTracking().Where(d => d.LineId == lineId).ToListAsync();
    }

    private CaptionSegment Segment(long seq)
        => new(seq, CaptionKind.Final, "th", 2, Clock.GetUtcNow().ToUnixTimeMilliseconds() - 500, 90, HEARD, "parakeet", 0.9);

    private static CaptionsRoomState Room(Guid run, bool keep)
        => CaptionsRoomState.Off with { State = CaptionsRunState.Live, RunId = run, KeepTranscript = keep };
}
