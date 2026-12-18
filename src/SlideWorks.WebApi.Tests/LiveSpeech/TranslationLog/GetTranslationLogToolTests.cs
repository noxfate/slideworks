using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Infrastructure.Identity;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.LiveSpeech.TranslationLog;

// get_translation_log (C5): the admin check reads the presenter's user row on every call (D7). Shapes only for the data, over a
// seeded talk; GetTranslationLogToolRealTests pins the values.
[TestFixture]
[CancelAfter(60000)]
public class GetTranslationLogToolTests : ApiTestFixture
{
    private const string ADMIN_ONLY = "Only an admin's agent can read the translation log.";

    [Test]
    public async Task GetTranslationLog_WhenAdminAgent_ShouldAnswerListObject()
    {
        await LoggedRunAsync();
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Ada);

        var (isError, json) = await agent.CallToolAsync("get_translation_log", new { });

        isError.ShouldBeFalse(json.ToString());
        JsonShape.AssertMatches(json, "admin-translation-log.json", ScreenShapes.AdminTranslationLog);
    }

    [Test]
    public async Task GetTranslationLog_WhenAdminAgentAsksForATalk_ShouldAnswerTalkObject()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Ada);

        var (isError, json) = await agent.CallToolAsync("get_translation_log", new { talk = (await LoggedRunAsync()).ToString() });

        isError.ShouldBeFalse(json.ToString());
        JsonShape.AssertMatches(json, "admin-translation-log-talk.json", ScreenShapes.AdminTranslationLogTalk);
    }

    [Test]
    public async Task GetTranslationLog_WhenTalkNotGuid_ShouldRefuseNoLog()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Ada);

        var (isError, json) = await agent.CallToolAsync("get_translation_log", new { talk = "not-a-run" });

        isError.ShouldBeTrue();
        json.GetString().ShouldBe("That talk has no log.");
    }

    [Test]
    public async Task GetTranslationLog_WhenNonAdminAgent_ShouldRefuseAdminOnly()
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);

        var (isError, json) = await agent.CallToolAsync("get_translation_log", new { });

        isError.ShouldBeTrue();
        json.GetString().ShouldBe(ADMIN_ONLY);
    }

    // An admin's token outlives their admin rights, so the check reads the user row each call.
    [Test]
    public async Task GetTranslationLog_WhenPresenterDemotedSinceTokenIssued_ShouldRefuseAdminOnly()
    {
        var person = TestUser.NewApproved();
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, person);
        await WithAccountsAsync(a => a.MakeAdminAsync(agent.PresenterId, by: null));
        (await agent.CallToolAsync("get_translation_log", new { })).IsError.ShouldBeFalse();

        await WithAccountsAsync(a => a.RemoveAdminAsync(agent.PresenterId, by: null));
        var (isError, json) = await agent.CallToolAsync("get_translation_log", new { });

        isError.ShouldBeTrue();
        json.GetString().ShouldBe(ADMIN_ONLY);
    }

    private async Task<Guid> LoggedRunAsync()
    {
        var deck = await LoggedTalks.DeckAsync(Client);
        var start = Clock.GetUtcNow();
        return await LoggedTalks.RunAsync(Factory.Services, deck, LoggedTalks.Full(1, start), LoggedTalks.AsHeard(2, start.AddSeconds(6)));
    }

    private async Task WithAccountsAsync(Func<IUserAccounts, Task> change)
    {
        using var scope = Factory.Services.CreateScope();
        await change(scope.ServiceProvider.GetRequiredService<IUserAccounts>());
    }
}
