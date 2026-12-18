using SlideWorks.Core;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.LiveSpeech.TranslationLog;

// get_translation_log (C5) over seeded rows: an admin's agent reads the same talks and lines as the admin page, on any
// person's deck. The deck here is Sam's; the agent is Ada's.
[TestFixture]
[CancelAfter(60000)]
public class GetTranslationLogToolRealTests : ApiTestFixture
{
    private const string NO_LOG = "That talk has no log.";

    [Test]
    public async Task GetTranslationLog_WhenAdminAgentAndTalk_ShouldAnswerRealLines()
    {
        var deck = await LoggedTalks.DeckAsync(Client);
        var start = Clock.GetUtcNow();
        var run = await LoggedTalks.RunAsync(Factory.Services, deck,
            LoggedTalks.Unlogged(1, start), LoggedTalks.Full(2, start.AddSeconds(3)), LoggedTalks.AsHeard(3, start.AddSeconds(9)));
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Ada);

        var (isError, talk) = await agent.CallToolAsync("get_translation_log", new { talk = run.ToString() });

        isError.ShouldBeFalse(talk.ToString());
        talk.GetProperty("runId").GetString().ShouldBe(run.ToString());
        talk.GetProperty("deckId").GetString().ShouldBe(deck);
        talk.GetProperty("started").GetString().ShouldBe(DisplayDate.Format(start.AddSeconds(3)));
        talk.GetProperty("languages").EnumerateArray().Select(l => l.GetString()).ShouldBe(["ja", "th"]);
        var lines = talk.GetProperty("lines").EnumerateArray().ToList();
        lines.Select(l => l.GetProperty("seq").GetInt32()).ShouldBe([2, 3]);
        (lines[0].GetProperty("heard").GetString(), lines[0].GetProperty("cleaned").GetString(), lines[0].GetProperty("revised").GetString())
            .ShouldBe(("so the road map has three themes", "So the roadmap has three themes.", "So, the roadmap has three themes."));
        lines[0].GetProperty("deliveries")[1].GetProperty("text").GetString().ShouldBe("แผนงานมีสามหัวข้อ");
        (lines[1].GetProperty("at").GetString(), lines[1].GetProperty("deliveries")[0].GetProperty("outcome").GetString()).ShouldBe(("00:06", "unreachable"));

        var (listError, list) = await agent.CallToolAsync("get_translation_log", new { });

        listError.ShouldBeFalse(list.ToString());
        var row = list.GetProperty("talks").EnumerateArray().Single(t => t.GetProperty("runId").GetString() == run.ToString());
        row.GetProperty("lines").GetInt32().ShouldBe(2);
    }

    [Test]
    public async Task GetTranslationLog_WhenTalkNotGuid_ShouldSayNoLog()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Ada);

        var (isError, json) = await agent.CallToolAsync("get_translation_log", new { talk = "Q3 roadmap" });

        isError.ShouldBeTrue();
        json.GetString().ShouldBe(NO_LOG);
    }

    [Test]
    public async Task GetTranslationLog_WhenUnknownTalk_ShouldSayNoLog()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Ada);

        var (isError, json) = await agent.CallToolAsync("get_translation_log", new { talk = Guid.NewGuid().ToString() });

        isError.ShouldBeTrue();
        json.GetString().ShouldBe(NO_LOG);
    }
}
