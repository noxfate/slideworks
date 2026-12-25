using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using SlideWorks.WebApi.Tests.Decks;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Feedback;

[TestFixture]
[CancelAfter(30000)]
public class AddCommentTests : ApiTestFixture
{
    private McpTestClient _agent = null!;
    private string _deck = null!;

    [OneTimeSetUp]
    public async Task SeedDeck()
    {
        _agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        _deck = await DeckSeed.CreateDeckAsync(_agent);
        await DeckSeed.AddQuoteAsync(_agent, _deck, "Ship early");
    }

    [OneTimeTearDown]
    public async Task Dispose() => await _agent.DisposeAsync();

    [Test]
    public async Task Add_WhenOwner_ReturnsOpenComment()
    {
        var response = await Client.PostAsJsonAsync($"/api/decks/{_deck}/slides/1/feedback", new { text = "Needs more context." });

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("status").GetString().ShouldBe("open");
        body.GetProperty("isOwn").GetBoolean().ShouldBeTrue();
        body.GetProperty("author").GetString().ShouldBe(TestUser.Sam.Name);
        body.GetProperty("text").GetString().ShouldBe("Needs more context.");
        body.GetProperty("id").GetString().ShouldNotBeNull();
    }

    [Test]
    public async Task Add_WhenWriter_ReturnsComment()
    {
        await _agent.CallToolAsync("set_sharing", new { deck = _deck, level = "named", person = TestUser.Alex.Email, access = "write" });
        using var alexClient = ClientFor(TestUser.Alex);

        var response = await alexClient.PostAsJsonAsync($"/api/decks/{_deck}/slides/1/feedback", new { text = "Alex's note." });

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("author").GetString().ShouldBe(TestUser.Alex.Name);
        body.GetProperty("isOwn").GetBoolean().ShouldBeTrue();
    }

    [Test]
    public async Task Add_WhenReadOnly_Returns404()
    {
        using var miraClient = ClientFor(TestUser.Mira);

        var response = await miraClient.PostAsJsonAsync($"/api/decks/{_deck}/slides/1/feedback", new { text = "Mira's note." });

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task Add_WhenUnauthenticated_Returns401()
    {
        using var anon = ClientFor(TestUser.Anonymous);

        var response = await anon.PostAsJsonAsync($"/api/decks/{_deck}/slides/1/feedback", new { text = "Anonymous note." });

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    [Test]
    public async Task GetFeedback_WhenOwner_IncludesAddedComment()
    {
        await Client.PostAsJsonAsync($"/api/decks/{_deck}/slides/1/feedback", new { text = "Visible comment." });

        var response = await Client.GetAsync($"/api/decks/{_deck}/feedback");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var slides = body.GetProperty("slides").EnumerateArray().ToList();
        slides.ShouldNotBeEmpty();
        var commentCount = slides.Sum(s => s.GetProperty("comments").GetArrayLength());
        commentCount.ShouldBeGreaterThan(0);
    }
}
