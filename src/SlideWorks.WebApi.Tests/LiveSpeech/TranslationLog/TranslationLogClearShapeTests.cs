using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.LiveSpeech.TranslationLog;

// Both clears answer with the list (C4). Shapes and codes only; what a clear nulls is pinned over real rows.
[TestFixture]
public class TranslationLogClearShapeTests : ApiTestFixture
{
    private const string BASE = "/api/admin/translation-log";

    protected override TestUser SignedInAs => TestUser.Ada;

    [Test]
    public async Task ClearTalk_WhenAdmin_ShouldMatchListSample()
    {
        var run = await TranslationLogClearTests.SeedLoggedRunAsync(Client, Factory.Services);

        using var response = await Client.PostAsync($"{BASE}/{run}/clear", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonShape.AssertMatches(await response.Content.ReadFromJsonAsync<JsonElement>(), "admin-translation-log.json", ScreenShapes.AdminTranslationLog);
    }

    [Test]
    public async Task ClearAll_WhenAdmin_ShouldMatchListSample()
    {
        await TranslationLogClearTests.SeedLoggedRunAsync(Client, Factory.Services);

        using var response = await Client.PostAsync($"{BASE}/clear", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonShape.AssertMatches(await response.Content.ReadFromJsonAsync<JsonElement>(), "admin-translation-log.json", ScreenShapes.AdminTranslationLog);
    }

    [Test]
    public async Task ClearTalk_WhenRunIdNotGuid_ShouldAnswer404()
    {
        using var response = await Client.PostAsync($"{BASE}/not-a-run/clear", null);

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }
}
