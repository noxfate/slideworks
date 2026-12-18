using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Features.TranslationEngine.Data;
using SlideWorks.WebApi.Tests.Support;
using SlideWorks.WebApi.Tests.Support.ApiOnly.TranslationEngine;

namespace SlideWorks.WebApi.Tests.TranslationEngine.Settings;

// PUT /api/admin/translations/log and ITranslationLogSwitch (SW-1462 C2). The switch shares the one debug settings row with
// caption debug: no row is off, the first switch makes the row with the other switch off, and neither switch changes the
// other. This host's tests each set the state they start from; a test that needs no row at all has a nested fixture (its
// own host), because the row is one per database.
[TestFixture]
public class TranslationLogWriteTests : TranslationSettingsFixture
{
    [Test]
    public async Task SetTranslationLog_WhenAdminTurnsOn_ShouldAnswerViewWithTranslationLogTrue()
    {
        (await PutLogAsync(Client, false)).EnsureSuccessStatusCode();

        using var on = await PutLogAsync(Client, true);

        on.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await TranslationLogAsync(on)).ShouldBeTrue();
        (await TranslationLogAsync(await Client.GetAsync(BASE))).ShouldBeTrue();
        var row = (await DebugRowsAsync(Factory.Services)).ShouldHaveSingleItem();
        (row.Id, row.TranslationLog, row.ChangedByUserId).ShouldBe((TranslationDebugSettingsRow.SINGLE_ID, true, await AdaIdAsync()));
    }

    [Test]
    public async Task SetTranslationLog_WhenAdminTurnsOff_ShouldAnswerViewWithTranslationLogFalse()
    {
        (await PutLogAsync(Client, true)).EnsureSuccessStatusCode();

        using var off = await PutLogAsync(Client, false);

        off.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await TranslationLogAsync(off)).ShouldBeFalse();
        (await DebugRowsAsync(Factory.Services)).ShouldHaveSingleItem().TranslationLog.ShouldBeFalse();
    }

    [Test]
    public async Task SetCaptionDebug_WhenLogOn_ShouldLeaveTranslationLogOn()
    {
        (await PutLogAsync(Client, true)).EnsureSuccessStatusCode();

        using var debugOn = await Client.PutAsJsonAsync($"{BASE}/debug", new { on = true });
        using var debugOff = await Client.PutAsJsonAsync($"{BASE}/debug", new { on = false });

        (await TranslationLogAsync(debugOn)).ShouldBeTrue();
        (await TranslationLogAsync(debugOff)).ShouldBeTrue();
        var row = (await DebugRowsAsync(Factory.Services)).ShouldHaveSingleItem();
        (row.CaptionDebug, row.TranslationLog).ShouldBe((false, true));
    }

    [Test]
    public async Task SetTranslationLog_WhenCaptionDebugOn_ShouldLeaveCaptionDebugOn()
    {
        (await Client.PutAsJsonAsync($"{BASE}/debug", new { on = true })).EnsureSuccessStatusCode();

        (await PutLogAsync(Client, true)).EnsureSuccessStatusCode();
        (await PutLogAsync(Client, false)).EnsureSuccessStatusCode();

        var row = (await DebugRowsAsync(Factory.Services)).ShouldHaveSingleItem();
        (row.CaptionDebug, row.TranslationLog).ShouldBe((true, false));
        (await Client.PutAsJsonAsync($"{BASE}/debug", new { on = false })).EnsureSuccessStatusCode();
    }

    [Test]
    public async Task TranslationLogSwitch_WhenTurnedOn_ShouldBeOnForTheNextRead()
    {
        (await PutLogAsync(Client, false)).EnsureSuccessStatusCode();
        (await IsOnAsync(Factory.Services)).ShouldBeFalse();

        (await PutLogAsync(Client, true)).EnsureSuccessStatusCode();

        (await IsOnAsync(Factory.Services)).ShouldBeTrue();
    }

    [Test]
    public async Task SetTranslationLog_WhenAnonymous_ShouldAnswer401()
    {
        (await PutLogAsync(Client, false)).EnsureSuccessStatusCode();
        using var anonymous = ClientFor(TestUser.Anonymous);

        using var refused = await PutLogAsync(anonymous, true);

        refused.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
        (await IsOnAsync(Factory.Services)).ShouldBeFalse();
    }

    [Test]
    public async Task SetTranslationLog_WhenNonAdmin_ShouldAnswer403()
    {
        (await PutLogAsync(Client, false)).EnsureSuccessStatusCode();
        using var sam = ClientFor(TestUser.Sam);

        using var refused = await PutLogAsync(sam, true);

        refused.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        (await ErrorAsync(refused)).ShouldBe("Admins only");
        (await IsOnAsync(Factory.Services)).ShouldBeFalse();
    }

    [Test]
    public async Task SetTranslationLog_WhenPending_ShouldAnswer403PendingApproval()
    {
        (await PutLogAsync(Client, false)).EnsureSuccessStatusCode();
        using var pending = ClientFor(TestUser.NewPending());

        using var refused = await PutLogAsync(pending, true);

        refused.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        (await ErrorAsync(refused)).ShouldBe("pending_approval");
        (await IsOnAsync(Factory.Services)).ShouldBeFalse();
    }

    [Test]
    public async Task SetTranslationLog_WhenOnMissing_ShouldAnswer400()
    {
        (await PutLogAsync(Client, false)).EnsureSuccessStatusCode();

        using var refused = await Client.PutAsJsonAsync($"{BASE}/log", new { });

        refused.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        (await IsOnAsync(Factory.Services)).ShouldBeFalse();
    }

    private static Task<HttpResponseMessage> PutLogAsync(HttpClient client, bool on)
        => client.PutAsJsonAsync($"{BASE}/log", new { on });

    private static async Task<bool> TranslationLogAsync(HttpResponseMessage response)
        => (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("translationLog").GetBoolean();

    private static async Task<IReadOnlyList<TranslationDebugSettingsRow>> DebugRowsAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        return await db.TranslationDebugSettings.AsNoTracking().ToListAsync();
    }

    private static async Task<bool> IsOnAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<ITranslationLogSwitch>().IsOnAsync(CancellationToken.None);
    }

    // A host where nothing has made the debug settings row yet.
    [TestFixture]
    public class NoRowRead : TranslationSettingsFixture
    {
        [Test]
        public async Task TranslationLogSwitch_WhenNoRow_ShouldBeOff()
        {
            (await DebugRowsAsync(Factory.Services)).ShouldBeEmpty();

            (await IsOnAsync(Factory.Services)).ShouldBeFalse();
            (await TranslationLogAsync(await Client.GetAsync(BASE))).ShouldBeFalse();
        }
    }

    // The first switch of a host makes the row: the log's switch makes it with caption debug off.
    [TestFixture]
    public class NoRowFirstSwitch : TranslationSettingsFixture
    {
        [Test]
        public async Task SetTranslationLog_WhenNoRowYet_ShouldLeaveCaptionDebugOff()
        {
            (await DebugRowsAsync(Factory.Services)).ShouldBeEmpty();

            using var on = await PutLogAsync(Client, true);

            on.StatusCode.ShouldBe(HttpStatusCode.OK);
            var row = (await DebugRowsAsync(Factory.Services)).ShouldHaveSingleItem();
            (row.CaptionDebug, row.TranslationLog).ShouldBe((false, true));
            var body = await on.Content.ReadFromJsonAsync<JsonElement>();
            (body.GetProperty("captionDebug").GetBoolean(), body.GetProperty("translationLog").GetBoolean()).ShouldBe((false, true));
        }
    }

    // Two admins turn the log on at the same moment on a host with no row: both are answered, and one row holds the log on.
    [TestFixture]
    public class TwoAdminsAtOnce : TranslationSettingsFixture
    {
        [Test]
        public async Task SetTranslationLog_WhenTwoAdminsSwitchAtOnce_ShouldKeepOneRowWithTheLogOn()
        {
            using var second = ClientFor(TestUser.Ada);
            // Ada signs in before the race, so the two switches race each other and not her first sign-in.
            (await Client.GetAsync(BASE)).EnsureSuccessStatusCode();
            (await DebugRowsAsync(Factory.Services)).ShouldBeEmpty();

            var answers = await Task.WhenAll(PutLogAsync(Client, true), PutLogAsync(second, true));

            answers.Select(answer => answer.StatusCode).ShouldBe([HttpStatusCode.OK, HttpStatusCode.OK]);
            var row = (await DebugRowsAsync(Factory.Services)).ShouldHaveSingleItem();
            (row.CaptionDebug, row.TranslationLog).ShouldBe((false, true));
            foreach (var answer in answers)
            {
                answer.Dispose();
            }
        }
    }

    // The log's first insert meets the row a caption debug switch made after the log's read (the savepoint path): the log
    // changes that row and caption debug stays on. The read is hidden, so the clash happens on every provider.
    [TestFixture]
    public class FirstInsertRace : TranslationSettingsFixture
    {
        private readonly DebugRowReadHide _hide = new();

        protected override Action<IServiceCollection>? ConfigureTestServices => services => _hide.AddTo(services);

        [Test]
        public async Task SetTranslationLog_WhenCaptionDebugInsertWinsTheRace_ShouldChangeThatRowAndKeepCaptionDebugOn()
        {
            (await Client.PutAsJsonAsync($"{BASE}/debug", new { on = true })).EnsureSuccessStatusCode();
            _hide.Hide(1);

            using var on = await PutLogAsync(Client, true);

            on.StatusCode.ShouldBe(HttpStatusCode.OK);
            var row = (await DebugRowsAsync(Factory.Services)).ShouldHaveSingleItem();
            (row.CaptionDebug, row.TranslationLog).ShouldBe((true, true));
            var body = await on.Content.ReadFromJsonAsync<JsonElement>();
            (body.GetProperty("captionDebug").GetBoolean(), body.GetProperty("translationLog").GetBoolean()).ShouldBe((true, true));
        }
    }
}
