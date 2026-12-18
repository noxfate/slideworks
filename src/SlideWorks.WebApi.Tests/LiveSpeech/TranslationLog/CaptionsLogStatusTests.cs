using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using SlideWorks.WebApi.Tests.Sharing;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.LiveSpeech.TranslationLog;

// GET /api/decks/{id}/captions/log (C3): the deck's presenter learns whether the server logs. Shape only; the answer's value
// is pinned over the real switch in CaptionsLogStatusRealTests.
[TestFixture]
public class CaptionsLogStatusTests : ApiTestFixture
{
    [Test]
    public async Task CaptionsLogStatus_WhenOwner_ShouldMatchSample()
    {
        var deck = await SharingApi.CreateDeckAsync(Client);

        using var response = await Client.GetAsync($"/api/decks/{deck}/captions/log");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonShape.AssertMatches(await response.Content.ReadFromJsonAsync<JsonElement>(), "captions-log-status.json", ScreenShapes.CaptionsLogStatus);
    }

    [Test]
    public async Task CaptionsLogStatus_WhenNotPresenter_ShouldAnswer404()
    {
        var deck = await SharingApi.CreateDeckAsync(Client);
        using var stranger = ClientFor(TestUser.NewApproved());

        using var response = await stranger.GetAsync($"/api/decks/{deck}/captions/log");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error").GetString().ShouldBe("Deck not found");
    }

    [Test]
    public async Task CaptionsLogStatus_WhenAnonymous_ShouldAnswer401()
    {
        var deck = await SharingApi.CreateDeckAsync(Client);
        using var anonymous = ClientFor(TestUser.Anonymous);

        using var response = await anonymous.GetAsync($"/api/decks/{deck}/captions/log");

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }
}
