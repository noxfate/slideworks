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
    private async Task<(string Deck, Guid CommentId)> SeedDeckWithCommentAsync()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        var addResponse = await Client.PostAsJsonAsync($"/api/decks/{deck}/slides/1/feedback", new { text = "Review needed." });
        var body = await addResponse.Content.ReadFromJsonAsync<JsonElement>();
        var commentId = body.GetProperty("id").GetString()!;
        return (deck, Guid.Parse(commentId));
    }

    [Test]
    public async Task Resolve_WhenOwner_SetsStatus()
    {
        var (deck, commentId) = await SeedDeckWithCommentAsync();

        var response = await Client.PostAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}/resolve", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("status").GetString().ShouldBe("resolved");
    }

    [Test]
    public async Task Reject_WhenOwner_SetsStatus()
    {
        var (deck, commentId) = await SeedDeckWithCommentAsync();

        var response = await Client.PostAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}/reject", null);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("status").GetString().ShouldBe("rejected");
    }

    [Test]
    public async Task Resolve_WhenWriter_Returns403()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        await agent.CallToolAsync("set_sharing", new { deck, level = "named", person = TestUser.Alex.Email, access = "write" });
        var addResponse = await Client.PostAsJsonAsync($"/api/decks/{deck}/slides/1/feedback", new { text = "Review." });
        var body = await addResponse.Content.ReadFromJsonAsync<JsonElement>();
        var commentId = body.GetProperty("id").GetString()!;

        using var alexClient = ClientFor(TestUser.Alex);
        var response = await alexClient.PostAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}/resolve", null);

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [Test]
    public async Task Resolve_WhenAlreadyResolved_Returns409()
    {
        var (deck, commentId) = await SeedDeckWithCommentAsync();
        await Client.PostAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}/resolve", null);

        var response = await Client.PostAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}/resolve", null);

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
    }
}
