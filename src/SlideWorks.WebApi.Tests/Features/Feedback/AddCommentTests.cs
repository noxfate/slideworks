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
    [Test]
    public async Task Add_WhenOwner_ReturnsComment()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");

        var response = await Client.PostAsJsonAsync($"/api/decks/{deck}/slides/1/feedback", new { text = "Needs a stronger opening." });

        response.StatusCode.ShouldBe(HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("status").GetString().ShouldBe("open");
        body.GetProperty("isOwn").GetBoolean().ShouldBeTrue();
        body.GetProperty("author").GetString().ShouldNotBeNullOrEmpty();
    }

    [Test]
    public async Task Add_WhenWriter_ReturnsComment()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        await agent.CallToolAsync("set_sharing", new { deck, level = "named", person = TestUser.Alex.Email, access = "write" });

        using var alexClient = ClientFor(TestUser.Alex);
        var response = await alexClient.PostAsJsonAsync($"/api/decks/{deck}/slides/1/feedback", new { text = "Looks good." });

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
    }

    [Test]
    public async Task Add_WhenReadOnly_Returns404()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        await agent.CallToolAsync("set_sharing", new { deck, level = "named", person = TestUser.Alex.Email, access = "read" });

        using var alexClient = ClientFor(TestUser.Alex);
        var response = await alexClient.PostAsJsonAsync($"/api/decks/{deck}/slides/1/feedback", new { text = "Comment." });

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task Add_WhenUnauthenticated_Returns401()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");

        using var anonClient = ClientFor(TestUser.Anonymous);
        var response = await anonClient.PostAsJsonAsync($"/api/decks/{deck}/slides/1/feedback", new { text = "Comment." });

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    [Test]
    public async Task GetFeedback_WhenOwner_IncludesComment()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        await Client.PostAsJsonAsync($"/api/decks/{deck}/slides/1/feedback", new { text = "Review this." });

        var response = await Client.GetAsync($"/api/decks/{deck}/feedback");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var slides = body.GetProperty("slides").EnumerateArray().ToList();
        slides.Count.ShouldBe(1);
        slides[0].GetProperty("number").GetInt32().ShouldBe(1);
        slides[0].GetProperty("comments").EnumerateArray().ToList().Count.ShouldBe(1);
    }
}
