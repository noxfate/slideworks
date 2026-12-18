using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.LiveSpeech.Data;
using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Tests.Sharing;
using SlideWorks.WebApi.Tests.Support;
using SlideWorks.WebApi.Tests.Support.Storage;
using SlideWorks.WebApi.Tests.Support.Timing;

namespace SlideWorks.WebApi.Tests.LiveSpeech.TranslationLog;

// The two clears (C1's clear rule, D11), read back from the database. Which talks the list then shows is the reader's.
[TestFixture]
public class TranslationLogClearTests : ApiTestFixture
{
    private const string BASE = "/api/admin/translation-log";
    private static readonly DateTimeOffset T0 = new(2026, 12, 16, 14, 5, 0, TimeSpan.Zero);

    private readonly AfterReadGate _afterRead = new("CaptionLines");
    private readonly ReadHold _readHold = new("CaptionLines");

    protected override TestUser SignedInAs => TestUser.Ada;

    protected override Action<IServiceCollection>? ConfigureTestServices => services =>
    {
        services.ConfigureAppDbContext(options => options.AddInterceptors(_readHold, _afterRead));
    };

    [TearDown]
    public void ReleaseHolds()
    {
        _afterRead.Release();
        _readHold.Disarm();
    }

    // One logged run with two lines, each with deliveries and every text filled in. Answers the run id.
    public static async Task<Guid> SeedLoggedRunAsync(HttpClient admin, IServiceProvider services, Guid? run = null)
    {
        var deck = await SharingApi.CreateDeckAsync(admin);
        var runId = run ?? Guid.NewGuid();
        await TranslationLogRowSeed.SeedRunAsync(services, deck, runId, LoggedLines());
        return runId;
    }

    private static List<SeedLine> LoggedLines() =>
    [
        Line(1, true, "Welcome", "Welcome all", "Welcome, all", "ja", "ようこそ", "th", "ยินดีต้อนรับ"),
        Line(2, true, "Next slide", "Next slide.", null, "ja", "次のスライド", "th", "สไลด์ถัดไป"),
    ];

    private static SeedLine Line(int seq, bool logged, string? heard, string? cleaned, string? revised, string lang1, string text1, string lang2, string text2) =>
        new(seq, "en", seq, T0.AddSeconds(seq * 4), logged, heard, cleaned, revised, CleanupOutcome.Cleaned, "cleanup-model", null,
        [
            new SeedDelivery(lang1, text1, TranslationOutcome.Translated, "hy-mt2-1.8b", 400 + seq, 3),
            new SeedDelivery(lang2, text2, TranslationOutcome.Translated, "hy-mt2-1.8b", 500 + seq, 4),
        ]);

    private async Task<(List<CaptionLineRow> Lines, List<CaptionDeliveryRow> Deliveries)> RowsAsync(params Guid[] runs)
    {
        using var scope = Factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var lines = await db.CaptionLines.AsNoTracking().Where(l => runs.Contains(l.RunId)).OrderBy(l => l.RunId).ThenBy(l => l.Seq).ToListAsync();
        var ids = lines.Select(l => l.Id).ToList();
        var deliveries = await db.CaptionDeliveries.AsNoTracking().Where(d => ids.Contains(d.LineId)).ToListAsync();
        return (lines, deliveries);
    }

    private static string Fingerprint(CaptionLineRow l) => $"{l.Seq}|{l.Lang}|{l.Slide}|{l.ReceivedAt:O}|{l.SttModelId}|{l.CleanupOutcome}|{l.CleanupModelId}|{l.Logged}";

    private static string Fingerprint(CaptionDeliveryRow d) => $"{d.LineId}|{d.Lang}|{d.Outcome}|{d.TranslateModelId}|{d.TranslateMs}|{d.SendMs}";

    [Test]
    public async Task ClearTalk_WhenCalled_ShouldNullTextAndStampClearedButKeepRows()
    {
        var run = await SeedLoggedRunAsync(Client, Factory.Services);
        var before = await RowsAsync(run);
        Clock.Advance(TimeSpan.FromMinutes(5));

        using var response = await Client.PostAsync($"{BASE}/{run}/clear", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonShape.AssertMatches(await response.Content.ReadFromJsonAsync<JsonElement>(), "admin-translation-log.json", ScreenShapes.AdminTranslationLog);
        var after = await RowsAsync(run);
        after.Lines.Count.ShouldBe(2);
        after.Deliveries.Count.ShouldBe(4);
        after.Lines.ShouldAllBe(l => l.Text == null && l.CleanedText == null && l.RevisedText == null && l.LogClearedAt == Clock.GetUtcNow());
        after.Deliveries.ShouldAllBe(d => d.Text == null);
        after.Lines.Select(Fingerprint).ShouldBe(before.Lines.Select(Fingerprint));
        after.Deliveries.Select(Fingerprint).Order().ShouldBe(before.Deliveries.Select(Fingerprint).Order());
    }

    [Test]
    public async Task ClearTalk_WhenOtherRunLogged_ShouldLeaveItAlone()
    {
        var cleared = await SeedLoggedRunAsync(Client, Factory.Services);
        var other = await SeedLoggedRunAsync(Client, Factory.Services);

        using var response = await Client.PostAsync($"{BASE}/{cleared}/clear", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var (lines, deliveries) = await RowsAsync(other);
        lines.ShouldAllBe(l => l.Text != null && l.CleanedText != null && l.LogClearedAt == null);
        lines[0].RevisedText.ShouldBe("Welcome, all");
        deliveries.ShouldAllBe(d => d.Text != null);
    }

    [Test]
    public async Task ClearTalk_WhenLineNotLogged_ShouldLeaveItsKeepTranscriptText()
    {
        var deck = await SharingApi.CreateDeckAsync(Client);
        var run = Guid.NewGuid();
        await TranslationLogRowSeed.SeedRunAsync(Factory.Services, deck, run,
        [
            Line(1, true, "Logged line", "Logged line.", null, "ja", "ログ", "th", "บันทึก"),
            Line(2, false, "Kept transcript", null, null, "ja", "x", "th", "y"),
        ]);

        using var response = await Client.PostAsync($"{BASE}/{run}/clear", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var (lines, deliveries) = await RowsAsync(run);
        lines[0].Text.ShouldBeNull();
        lines[1].Text.ShouldBe("Kept transcript");
        lines[1].LogClearedAt.ShouldBeNull();
        deliveries.Where(d => d.LineId == lines[0].Id).ShouldAllBe(d => d.Text == null);
        deliveries.Where(d => d.LineId == lines[1].Id).Select(d => d.Text).Order().ShouldBe(["x", "y"]);
    }

    [Test]
    public async Task ClearTalk_WhenUnknownRun_ShouldAnswer404AndWriteNothing()
    {
        var other = await SeedLoggedRunAsync(Client, Factory.Services);
        var before = await RowsAsync(other);

        using var response = await Client.PostAsync($"{BASE}/{Guid.NewGuid()}/clear", null);

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error").GetString().ShouldBe("That talk has no log.");
        var after = await RowsAsync(other);
        after.Lines.Select(l => (l.Text, l.CleanedText, l.LogClearedAt)).ShouldBe(before.Lines.Select(l => (l.Text, l.CleanedText, l.LogClearedAt)));
    }

    [Test]
    public async Task ClearTalk_WhenAlreadyCleared_ShouldAnswer404()
    {
        var run = await SeedLoggedRunAsync(Client, Factory.Services);
        (await Client.PostAsync($"{BASE}/{run}/clear", null)).EnsureSuccessStatusCode();

        using var again = await Client.PostAsync($"{BASE}/{run}/clear", null);

        again.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    // Decision: of two clears of one talk at once, one wins and the other answers 404 (the loser's update finds nothing to clear).
    // Both read the uncleared line ids before either writes, so the loser guard is what turns the second into a 404.
    [Test]
    public async Task ClearTalk_WhenClearedTwiceAtOnce_ShouldLetOneWinAndAnswer404ToTheOther()
    {
        var run = await SeedLoggedRunAsync(Client, Factory.Services);
        _readHold.Arm();

        var codes = await Task.WhenAll(Enumerable.Range(0, 2).Select(async _ =>
        {
            using var response = await Client.PostAsync($"{BASE}/{run}/clear", null);
            return response.StatusCode;
        }));

        codes.Order().ShouldBe([HttpStatusCode.OK, HttpStatusCode.NotFound]);
        (await RowsAsync(run)).Lines.ShouldAllBe(l => l.Text == null && l.LogClearedAt != null);
    }

    // The clear has read lines 1 and 2 when line 3 is logged to the same run: line 3 stays, with its deliveries.
    [Test]
    public async Task ClearTalk_WhenLoggedLineWrittenWhileClearing_ShouldKeepTheNewLine()
    {
        var run = await SeedLoggedRunAsync(Client, Factory.Services);
        var deck = (await RowsAsync(run)).Lines[0].DeckId;
        _afterRead.Arm();
        var clearing = Client.PostAsync($"{BASE}/{run}/clear", null);
        await _afterRead.EnteredAsync();
        await TranslationLogRowSeed.SeedRunAsync(Factory.Services, deck, run, [Line(3, true, "Later", "Later.", null, "ja", "後で", "th", "ทีหลัง")]);
        _afterRead.Release();

        using var response = await clearing;

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var (lines, deliveries) = await RowsAsync(run);
        lines.Count.ShouldBe(3);
        lines.Take(2).ShouldAllBe(l => l.Text == null && l.CleanedText == null && l.RevisedText == null && l.LogClearedAt != null);
        deliveries.Where(d => d.LineId != lines[2].Id).ShouldAllBe(d => d.Text == null);
        lines[2].Text.ShouldBe("Later");
        lines[2].CleanedText.ShouldBe("Later.");
        lines[2].LogClearedAt.ShouldBeNull();
        deliveries.Where(d => d.LineId == lines[2].Id).Select(d => d.Text).Order().ShouldBe(new[] { "後で", "ทีหลัง" }.Order());
    }

    [Test]
    public async Task ClearAll_WhenCalled_ShouldClearEveryLoggedRun()
    {
        var first = await SeedLoggedRunAsync(Client, Factory.Services);
        var second = await SeedLoggedRunAsync(Client, Factory.Services);

        using var response = await Client.PostAsync($"{BASE}/clear", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var (lines, deliveries) = await RowsAsync(first, second);
        lines.Count.ShouldBe(4);
        deliveries.Count.ShouldBe(8);
        lines.ShouldAllBe(l => l.Text == null && l.CleanedText == null && l.RevisedText == null && l.LogClearedAt != null);
        deliveries.ShouldAllBe(d => d.Text == null);
    }
}
