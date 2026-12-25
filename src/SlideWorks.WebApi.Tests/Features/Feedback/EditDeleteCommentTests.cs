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

    private async Task<Guid> AddCommentAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync($"/api/decks/{_deck}/slides/1/feedback", new { text = "Original text." });
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return Guid.Parse(body.GetProperty("id").GetString()!);
    }

    [Test]
    public async Task Edit_WhenAuthor_UpdatesTextAndSetsEditedAt()
    {
        var id = await AddCommentAsync(Client);

        var response = await Client.PutAsJsonAsync($"/api/decks/{_deck}/slides/1/feedback/{id}", new { text = "Edited text." });

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("text").GetString().ShouldBe("Edited text.");
        body.GetProperty("editedAt").GetString().ShouldNotBeNull();
    }

    [Test]
    public async Task Edit_WhenNotAuthor_Returns400()
    {
        var id = await AddCommentAsync(Client);
        using var alexClient = ClientFor(TestUser.Alex);

        var response = await alexClient.PutAsJsonAsync($"/api/decks/{_deck}/slides/1/feedback/{id}", new { text = "Alex edits Sam's comment." });

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Test]
    public async Task Edit_WhenResolved_Returns409()
    {
        var id = await AddCommentAsync(Client);
        await Client.PostAsync($"/api/decks/{_deck}/slides/1/feedback/{id}/resolve", null);

        var response = await Client.PutAsJsonAsync($"/api/decks/{_deck}/slides/1/feedback/{id}", new { text = "Edit after resolve." });

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
    }

    [Test]
    public async Task Delete_WhenAuthor_Returns204AndHidesComment()
    {
        var id = await AddCommentAsync(Client);

        var deleteResponse = await Client.DeleteAsync($"/api/decks/{_deck}/slides/1/feedback/{id}");
        deleteResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);

        var feedbackResponse = await Client.GetAsync($"/api/decks/{_deck}/feedback");
        var body = await feedbackResponse.Content.ReadFromJsonAsync<JsonElement>();
        var allIds = body.GetProperty("slides").EnumerateArray()
            .SelectMany(s => s.GetProperty("comments").EnumerateArray())
            .Select(c => c.GetProperty("id").GetString())
            .ToList();
        allIds.ShouldNotContain(id.ToString());
    }

    [Test]
    public async Task Delete_WhenNotAuthor_Returns400()
    {
        var id = await AddCommentAsync(Client);
        using var alexClient = ClientFor(TestUser.Alex);

        var response = await alexClient.DeleteAsync($"/api/decks/{_deck}/slides/1/feedback/{id}");

        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }
}
