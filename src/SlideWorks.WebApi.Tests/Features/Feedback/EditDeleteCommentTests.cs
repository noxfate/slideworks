using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using SlideWorks.WebApi.Tests.Decks;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Feedback;

[TestFixture]
[CancelAfter(30000)]
public class EditDeleteCommentTests : ApiTestFixture
{
    private async Task<(string Deck, Guid CommentId)> SeedCommentAsync()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        var addResponse = await Client.PostAsJsonAsync($"/api/decks/{deck}/slides/1/feedback", new { text = "Original text." });
        var body = await addResponse.Content.ReadFromJsonAsync<JsonElement>();
        var commentId = body.GetProperty("id").GetString()!;
        return (deck, Guid.Parse(commentId));
    }

    [Test]
    public async Task Edit_WhenAuthor_UpdatesText()
    {
        var (deck, commentId) = await SeedCommentAsync();

        var response = await Client.PutAsJsonAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}", new { text = "Updated text." });

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("text").GetString().ShouldBe("Updated text.");
        body.GetProperty("editedAt").ValueKind.ShouldNotBe(JsonValueKind.Null);
    }

    [Test]
    public async Task Edit_WhenNotAuthor_Returns400()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        await agent.CallToolAsync("set_sharing", new { deck, level = "named", person = TestUser.Alex.Email, access = "write" });
        var addResponse = await Client.PostAsJsonAsync($"/api/decks/{deck}/slides/1/feedback", new { text = "Sam's comment." });
        var body = await addResponse.Content.ReadFromJsonAsync<JsonElement>();
        var commentId = body.GetProperty("id").GetString()!;

        using var alexClient = ClientFor(TestUser.Alex);
        var response = await alexClient.PutAsJsonAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}", new { text = "Alex editing." });

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Test]
    public async Task Edit_WhenResolved_Returns409()
    {
        var (deck, commentId) = await SeedCommentAsync();
        await Client.PostAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}/resolve", null);

        var response = await Client.PutAsJsonAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}", new { text = "Try to edit resolved." });

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
    }

    [Test]
    public async Task Delete_WhenAuthor_Returns204()
    {
        var (deck, commentId) = await SeedCommentAsync();

        var deleteResponse = await Client.DeleteAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}");
        var getResponse = await Client.GetAsync($"/api/decks/{deck}/feedback");

        deleteResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);
        var feedbackBody = await getResponse.Content.ReadFromJsonAsync<JsonElement>();
        feedbackBody.GetProperty("slides").EnumerateArray().ToList().Count.ShouldBe(0);
    }

    [Test]
    public async Task Delete_WhenNotAuthor_Returns400()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        await agent.CallToolAsync("set_sharing", new { deck, level = "named", person = TestUser.Alex.Email, access = "write" });
        var addResponse = await Client.PostAsJsonAsync($"/api/decks/{deck}/slides/1/feedback", new { text = "Sam's comment." });
        var body = await addResponse.Content.ReadFromJsonAsync<JsonElement>();
        var commentId = body.GetProperty("id").GetString()!;

        using var alexClient = ClientFor(TestUser.Alex);
        var response = await alexClient.DeleteAsync($"/api/decks/{deck}/slides/1/feedback/{commentId}");

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }
}
