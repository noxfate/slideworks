using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Tests.Playbooks;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Pages;

// The real page store's reads through the routes (SW-1430 C2). Sam, Alex and Mira are approved people. The fixture's
// database is shared, so every test finds its own pages by a purpose token of its own, never by position in the whole list.
[TestFixture]
public class PageQueriesTests : ApiTestFixture
{
    [Test]
    public async Task List_WhenYoursAndPublic_ShouldPutYoursFirstNewestFirst()
    {
        var token = Token();
        var theirs = await PageRowSeed.PageAsync(Factory, TestUser.Alex, Short(), purpose: token, visibility: Visibility.Public);
        var older = await PageRowSeed.PageAsync(Factory, TestUser.Sam, Short(), purpose: token);
        Clock.Advance(TimeSpan.FromMinutes(5));
        var newer = await PageRowSeed.PageAsync(Factory, TestUser.Sam, Short(), purpose: token, visibility: Visibility.Public);

        var view = await ListAsync($"q={token}");

        view.GetProperty("pages").EnumerateArray().Select(p => p.GetProperty("id").GetString()).ShouldBe([newer, older, theirs]);
        var rows = view.GetProperty("pages").EnumerateArray().ToList();
        rows[0].GetProperty("owner").ValueKind.ShouldBe(JsonValueKind.Null);
        rows[2].GetProperty("owner").GetString().ShouldBe(TestUser.Alex.Name);
        view.GetProperty("nextCursor").ValueKind.ShouldBe(JsonValueKind.Null);
        JsonShape.AssertMatches(view, PageScreenShapes.LIST_FILE, PageScreenShapes.List);
    }

    [Test]
    public async Task List_WhenScopePublic_ShouldLeaveOutYours()
    {
        var token = Token();
        var mine = await PageRowSeed.PageAsync(Factory, TestUser.Sam, Short(), purpose: token, visibility: Visibility.Public);
        var theirs = await PageRowSeed.PageAsync(Factory, TestUser.Alex, Short(), purpose: token, visibility: Visibility.Public);

        var all = await ListAsync($"q={token}&scope=public");
        var yours = await ListAsync($"q={token}&scope=yours");

        Ids(all).ShouldBe([theirs]);
        Ids(yours).ShouldBe([mine]);
    }

    [Test]
    public async Task List_WhenOver50_ShouldPageWithCursor()
    {
        var token = Token();
        for (var i = 0; i < 51; i++)
        {
            await PageRowSeed.PageAsync(Factory, TestUser.Sam, Short(), purpose: token);
        }

        var first = await ListAsync($"q={token}");
        var cursor = first.GetProperty("nextCursor").GetString();
        var second = await ListAsync($"q={token}&cursor={Uri.EscapeDataString(cursor!)}");

        first.GetProperty("pages").GetArrayLength().ShouldBe(50);
        cursor.ShouldNotBeNullOrEmpty();
        second.GetProperty("pages").GetArrayLength().ShouldBe(1);
        second.GetProperty("nextCursor").ValueKind.ShouldBe(JsonValueKind.Null);
        Ids(first).ShouldNotContain(Ids(second)[0]);
    }

    [Test]
    public async Task List_WhenCursorBad_ShouldAnswer400()
    {
        foreach (var cursor in new[] { "not-base64!", Convert.ToBase64String("abc"u8.ToArray()), Convert.ToBase64String("-3"u8.ToArray()) })
        {
            using var response = await Client.GetAsync($"/api/pages?cursor={Uri.EscapeDataString(cursor)}");

            response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
        }
    }

    [Test]
    public async Task List_WhenQueryMatchesOwnerName_ShouldFind()
    {
        var id = await PageRowSeed.PageAsync(Factory, TestUser.Mira, Short(), name: "Zebra stripes", purpose: Token(), visibility: Visibility.Public);

        var byOwner = await ListAsync($"q={Uri.EscapeDataString(TestUser.Mira.Name.ToUpperInvariant())}&scope=public");
        var byName = await ListAsync("q=zEbRa%20STRIPES");

        Ids(byOwner).ShouldContain(id);
        Ids(byName).ShouldContain(id);
    }

    [Test]
    public async Task List_WhenStrangersPrivatePage_ShouldNotList()
    {
        var token = Token();
        var secret = await PageRowSeed.PageAsync(Factory, TestUser.Alex, Short(), name: "Hidden " + token, purpose: token);
        var shared = await PageRowSeed.PageAsync(Factory, TestUser.Alex, Short(), purpose: token, visibility: Visibility.Public);

        var found = await ListAsync($"q={token}");
        using var get = await Client.GetAsync($"/api/pages/{secret}");

        Ids(found).ShouldBe([shared]);
        get.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task List_WhenPageGoesPrivateBetweenCalls_ShouldDisappearFromTheSecond()
    {
        var token = Token();
        var id = await PageRowSeed.PageAsync(Factory, TestUser.Alex, Short(), purpose: token, visibility: Visibility.Public);
        Ids(await ListAsync($"q={token}")).ShouldBe([id]);

        await PageRowSeed.VisibilityAsync(Factory, id, Visibility.Private);

        Ids(await ListAsync($"q={token}")).ShouldBeEmpty();
    }

    [Test]
    public async Task Get_WhenUsedByOthers_ShouldCountOthersButNotNameThem()
    {
        var page = await PageRowSeed.PageAsync(Factory, TestUser.Sam, Short(), visibility: Visibility.Public);
        var mine = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Sam, Short(), name: "Sam's own");
        var alexes = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Alex, Short(), name: "Alex's secret playbook");
        var miras = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Mira, Short(), name: "Mira's secret playbook");
        await PlaybookRowSeed.PartsAsync(Factory, mine, new PlaybookSeedPart(page, "Page"));
        await PlaybookRowSeed.PartsAsync(Factory, alexes, new PlaybookSeedPart(page, "Page"));
        await PlaybookRowSeed.PartsAsync(Factory, miras, new PlaybookSeedPart(page, "Page"));

        var raw = await Client.GetStringAsync($"/api/pages/{page}");
        var view = JsonDocument.Parse(raw).RootElement;

        view.GetProperty("usedIn").GetProperty("others").GetInt32().ShouldBe(2);
        view.GetProperty("usedIn").GetProperty("yours").EnumerateArray().Select(p => p.GetProperty("name").GetString()).ShouldBe(["Sam's own"]);
        raw.ShouldNotContain("secret playbook");
        JsonShape.AssertMatches(view, PageScreenShapes.EDITOR_FILE, PageScreenShapes.Editor);
    }

    [Test]
    public async Task UsedIn_WhenPagePrivateInOthersPlaybook_ShouldNotCountIt()
    {
        var page = await PageRowSeed.PageAsync(Factory, TestUser.Sam, Short(), purpose: Token());
        var alexes = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Alex, Short());
        var own = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Sam, Short());
        await PlaybookRowSeed.PartsAsync(Factory, alexes, new PlaybookSeedPart(page, "Page"));
        await PlaybookRowSeed.PartsAsync(Factory, own, new PlaybookSeedPart(page, "Page"));

        var view = await Client.GetFromJsonAsync<JsonElement>($"/api/pages/{page}");
        var row = (await ListAsync("scope=yours")).GetProperty("pages").EnumerateArray().Single(p => p.GetProperty("id").GetString() == page);

        view.GetProperty("usedIn").GetProperty("others").GetInt32().ShouldBe(0);
        row.GetProperty("usedIn").GetProperty("playbooks").GetInt32().ShouldBe(1);
        row.GetProperty("usedIn").GetProperty("yours").GetInt32().ShouldBe(1);
    }

    [Test]
    public async Task UsedIn_WhenPlaybookDeleted_ShouldNotCountIt()
    {
        var page = await PageRowSeed.PageAsync(Factory, TestUser.Sam, Short(), visibility: Visibility.Public);
        var gone = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Alex, Short());
        await PlaybookRowSeed.PartsAsync(Factory, gone, new PlaybookSeedPart(page, "Page"));
        await PlaybookRowSeed.DeletedAsync(Factory, gone);

        var view = await Client.GetFromJsonAsync<JsonElement>($"/api/pages/{page}");

        view.GetProperty("usedIn").GetProperty("others").GetInt32().ShouldBe(0);
    }

    [Test]
    public async Task Resolve_WhenShortNameYoursAndPublic_ShouldAnswerCandidates()
    {
        var shortName = Short();
        var mine = await PageRowSeed.PageAsync(Factory, TestUser.Sam, shortName);
        var theirs = await PageRowSeed.PageAsync(Factory, TestUser.Alex, shortName, visibility: Visibility.Public);
        var strangers = await PageRowSeed.PageAsync(Factory, TestUser.Mira, shortName);
        await using var scope = Factory.Services.CreateAsyncScope();
        var sam = await ActorAsync(scope, TestUser.Sam);
        var queries = scope.ServiceProvider.GetRequiredService<IPageQueries>();

        var result = await queries.ResolveAsync(sam, shortName);
        var byId = await queries.ResolveAsync(sam, theirs);

        result.Page.ShouldBeNull();
        result.Candidates!.Select(c => c.Id).Order().ShouldBe(new[] { mine, theirs }.Order());
        result.Candidates!.Single(c => c.Id == mine).Owner.ShouldBeNull();
        result.Candidates!.Select(c => c.Id).ShouldNotContain(strangers);
        byId.Page!.Id.ShouldBe(theirs);
    }

    [Test]
    public async Task Resolve_WhenOneMatchByShortName_ShouldAnswerThePage()
    {
        var shortName = Short();
        var id = await PageRowSeed.PageAsync(Factory, TestUser.Sam, shortName);
        await using var scope = Factory.Services.CreateAsyncScope();
        var sam = await ActorAsync(scope, TestUser.Sam);

        var result = await scope.ServiceProvider.GetRequiredService<IPageQueries>().ResolveAsync(sam, shortName);

        result.Candidates.ShouldBeNull();
        result.Page!.Id.ShouldBe(id);
    }

    [Test]
    public async Task Resolve_WhenDeleted_ShouldBeNotFound()
    {
        var shortName = Short();
        var id = await PageRowSeed.PageAsync(Factory, TestUser.Sam, shortName);
        await PageRowSeed.DeletedAsync(Factory, id);
        await using var scope = Factory.Services.CreateAsyncScope();
        var sam = await ActorAsync(scope, TestUser.Sam);
        var queries = scope.ServiceProvider.GetRequiredService<IPageQueries>();

        await Should.ThrowAsync<NotFoundException>(() => queries.ResolveAsync(sam, shortName));
        await Should.ThrowAsync<NotFoundException>(() => queries.ResolveAsync(sam, id));
    }

    [Test]
    public async Task Resolve_WhenStrangersPrivatePage_ShouldBeNotFound()
    {
        var shortName = Short();
        var id = await PageRowSeed.PageAsync(Factory, TestUser.Alex, shortName);
        await using var scope = Factory.Services.CreateAsyncScope();
        var sam = await ActorAsync(scope, TestUser.Sam);
        var queries = scope.ServiceProvider.GetRequiredService<IPageQueries>();

        await Should.ThrowAsync<NotFoundException>(() => queries.ResolveAsync(sam, shortName));
        await Should.ThrowAsync<NotFoundException>(() => queries.ResolveAsync(sam, id));
    }

    private static async Task<PlaybookTestActor> ActorAsync(AsyncServiceScope scope, TestUser person)
    {
        var user = await TestPeople.SignInAsync(scope.ServiceProvider, person);
        return new PlaybookTestActor(user.Id, user.Email);
    }

    private async Task<JsonElement> ListAsync(string query)
        => await Client.GetFromJsonAsync<JsonElement>($"/api/pages?{query}");

    private static List<string?> Ids(JsonElement view)
        => [.. view.GetProperty("pages").EnumerateArray().Select(p => p.GetProperty("id").GetString())];

    private static string Short() => "t" + Guid.NewGuid().ToString("N")[..13];

    private static string Token() => "tok" + Guid.NewGuid().ToString("N")[..12];
}
