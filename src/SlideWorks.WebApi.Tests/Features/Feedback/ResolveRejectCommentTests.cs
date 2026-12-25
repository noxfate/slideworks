using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using SlideWorks.WebApi.Tests.Decks;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Feedback;

[TestFixture]
[CancelAfter(30000)]
public class ResolveRejectCommentTests : ApiTestFixture
{
    private McpTestClient _agent = null!;
    private string _deck = null!;

    [OneTimeSetUp]
    public async Task SeedDeck()
    {
        _agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        _deck = await DeckSeed.CreateDeckAsync(_agent);
        await DeckSeed.AddQuoteAsync(_agent, _deck, "Ship early");
        await _agent.CallToolAsync("set_sharing", new { deck = _deck, level = "named", person = TestUser.Alex.Email, access = "write" });
    }

    [OneTimeTearDown]
    public async Task Dispose() => await _agent.DisposeAsync();

    private async Task<Guid> AddCommentAsync()
    {
        var response = await Client.PostAsJsonAsync($"/api/decks/{_deck}/slides/1/feedback", new { text = "Needs attention." });
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return Guid.Parse(body.GetProperty("id").GetString()!);
    }

    [Test]
    public async Task Resolve_WhenOwner_SetsStatusResolved()
    {
        var id = await AddCommentAsync();

        var response = await Client.PostAsync($"/api/decks/{_deck}/slides/1/feedback/{id}/resolve", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("status").GetString().ShouldBe("resolved");
    }

    [Test]
    public async Task Reject_WhenOwner_SetsStatusRejected()
    {
        var id = await AddCommentAsync();

        var response = await Client.PostAsync($"/api/decks/{_deck}/slides/1/feedback/{id}/reject", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("status").GetString().ShouldBe("rejected");
    }

    [Test]
    public async Task Resolve_WhenWriter_Returns403()
    {
        var id = await AddCommentAsync();
        using var alexClient = ClientFor(TestUser.Alex);

        var response = await alexClient.PostAsync($"/api/decks/{_deck}/slides/1/feedback/{id}/resolve", null);

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Test]
    public async Task Resolve_WhenAlreadyResolved_Returns409()
    {
        var id = await AddCommentAsync();
        await Client.PostAsync($"/api/decks/{_deck}/slides/1/feedback/{id}/resolve", null);

        var response = await Client.PostAsync($"/api/decks/{_deck}/slides/1/feedback/{id}/resolve", null);

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
    }
}
