using System.Text.Json;
using SlideWorks.WebApi.Tests.Decks;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Feedback;

[TestFixture]
[CancelAfter(30000)]
public class FeedbackMcpTests : ApiTestFixture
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
    public async Task GetSlideFeedback_WhenCalled_ReturnsObjectWithSlidesWrapper()
    {
        var result = await McpWire.CallToolAsync(Factory, _agent.Tokens.AccessToken, "get_slide_feedback",
            JsonSerializer.Serialize(new { deck = _deck }));

        result.TryGetProperty("isError", out _).ShouldBeFalse(result.GetRawText());
        result.GetProperty("structuredContent").ValueKind.ShouldBe(JsonValueKind.Object, result.GetRawText());
        result.GetProperty("structuredContent").GetProperty("slides").ValueKind.ShouldBe(JsonValueKind.Array, result.GetRawText());
    }

    [Test]
    public async Task AddSlideFeedback_WhenCalled_ReturnsCommentObject()
    {
        var result = await McpWire.CallToolAsync(Factory, _agent.Tokens.AccessToken, "add_slide_feedback",
            JsonSerializer.Serialize(new { deck = _deck, slide = 1, text = "MCP wire test comment." }));

        result.TryGetProperty("isError", out _).ShouldBeFalse(result.GetRawText());
        var structured = result.GetProperty("structuredContent");
        structured.ValueKind.ShouldBe(JsonValueKind.Object, result.GetRawText());
        structured.GetProperty("status").GetString().ShouldBe("open");
        structured.GetProperty("id").ValueKind.ShouldBe(JsonValueKind.String, result.GetRawText());
    }

    [Test]
    public async Task ResolveSlideFeedback_WhenCalled_SetsStatusResolved()
    {
        var addResult = await McpWire.CallToolAsync(Factory, _agent.Tokens.AccessToken, "add_slide_feedback",
            JsonSerializer.Serialize(new { deck = _deck, slide = 1, text = "Resolve me via MCP." }));
        var commentId = addResult.GetProperty("structuredContent").GetProperty("id").GetString()!;

        var result = await McpWire.CallToolAsync(Factory, _agent.Tokens.AccessToken, "resolve_slide_feedback",
            JsonSerializer.Serialize(new { deck = _deck, slide = 1, comment_id = commentId }));

        result.TryGetProperty("isError", out _).ShouldBeFalse(result.GetRawText());
        result.GetProperty("structuredContent").GetProperty("status").GetString().ShouldBe("resolved");
    }

    [Test]
    public async Task RejectSlideFeedback_WhenCalled_SetsStatusRejected()
    {
        var addResult = await McpWire.CallToolAsync(Factory, _agent.Tokens.AccessToken, "add_slide_feedback",
            JsonSerializer.Serialize(new { deck = _deck, slide = 1, text = "Reject me via MCP." }));
        var commentId = addResult.GetProperty("structuredContent").GetProperty("id").GetString()!;

        var result = await McpWire.CallToolAsync(Factory, _agent.Tokens.AccessToken, "reject_slide_feedback",
            JsonSerializer.Serialize(new { deck = _deck, slide = 1, comment_id = commentId }));

        result.TryGetProperty("isError", out _).ShouldBeFalse(result.GetRawText());
        result.GetProperty("structuredContent").GetProperty("status").GetString().ShouldBe("rejected");
    }

    [Test]
    public async Task GetDeck_AfterAddingComment_ShowsOpenCommentsOnSlide()
    {
        await McpWire.CallToolAsync(Factory, _agent.Tokens.AccessToken, "add_slide_feedback",
            JsonSerializer.Serialize(new { deck = _deck, slide = 1, text = "Open comment check." }));

        var result = await McpWire.CallToolAsync(Factory, _agent.Tokens.AccessToken, "get_deck",
            JsonSerializer.Serialize(new { deck = _deck }));

        var slide1 = result.GetProperty("structuredContent").GetProperty("slides").EnumerateArray()
            .First(s => s.GetProperty("number").GetInt32() == 1);
        slide1.GetProperty("open_comments").GetInt32().ShouldBeGreaterThan(0);
    }
}
