using System.Text.Json;
using SlideWorks.WebApi.Tests.Decks;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Feedback;

[TestFixture]
[CancelAfter(30000)]
public class FeedbackMcpTests : ApiTestFixture
{
    [Test]
    public async Task GetSlideFeedback_WhenCalled_ReturnsSlideWrapper()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");

        var (isError, json) = await agent.CallToolAsync("get_slide_feedback", new { deck });

        isError.ShouldBeFalse(json.ToString());
        json.TryGetProperty("slides", out _).ShouldBeTrue();
    }

    [Test]
    public async Task AddSlideFeedback_WhenCalled_ReturnsComment()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");

        var (isError, json) = await agent.CallToolAsync("add_slide_feedback", new { deck, slide = 1, text = "Looks good." });

        isError.ShouldBeFalse(json.ToString());
        json.GetProperty("status").GetString().ShouldBe("open");
        json.GetProperty("id").GetString().ShouldNotBeNullOrEmpty();
    }

    [Test]
    public async Task ResolveSlideFeedback_WhenCalled_ChangesStatus()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        var (_, addJson) = await agent.CallToolAsync("add_slide_feedback", new { deck, slide = 1, text = "To resolve." });
        var commentId = addJson.GetProperty("id").GetString()!;

        var (isError, json) = await agent.CallToolAsync("resolve_slide_feedback", new { deck, slide = 1, comment_id = commentId });

        isError.ShouldBeFalse(json.ToString());
        json.GetProperty("status").GetString().ShouldBe("resolved");
    }

    [Test]
    public async Task RejectSlideFeedback_WhenCalled_ChangesStatus()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        var (_, addJson) = await agent.CallToolAsync("add_slide_feedback", new { deck, slide = 1, text = "To reject." });
        var commentId = addJson.GetProperty("id").GetString()!;

        var (isError, json) = await agent.CallToolAsync("reject_slide_feedback", new { deck, slide = 1, comment_id = commentId });

        isError.ShouldBeFalse(json.ToString());
        json.GetProperty("status").GetString().ShouldBe("rejected");
    }

    [Test]
    public async Task GetDeck_WhenCommentAdded_ShowsOpenComments()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, "quote", """{"quote":"Hello","attribution":"Sam"}""");
        await agent.CallToolAsync("add_slide_feedback", new { deck, slide = 1, text = "Open comment." });

        var (isError, json) = await agent.CallToolAsync("get_deck", new { deck });

        isError.ShouldBeFalse(json.ToString());
        var slide = json.GetProperty("slides").EnumerateArray().First(s => s.GetProperty("number").GetInt32() == 1);
        slide.GetProperty("open_comments").GetInt32().ShouldBe(1);
    }
}
