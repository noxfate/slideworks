using Microsoft.EntityFrameworkCore;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Playbooks;

[TestFixture]
public class PlaybookPartsDatabaseTests : ApiTestFixture
{
    [Test]
    public async Task Parts_WhenTwoPromptRows_ShouldBeRefusedByTheDatabase()
    {
        var id = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Sam, "two-prompts");

        var twice = () => PlaybookRowSeed.PartsAsync(Factory, id, PlaybookSeedPart.Prompt(), PlaybookSeedPart.Prompt());

        await twice.ShouldThrowAsync<DbUpdateException>();
    }

    [Test]
    public async Task Parts_WhenPromptHasPageId_ShouldBeRefusedByTheDatabase()
    {
        var page = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "prompt-with-page");
        var id = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Sam, "prompt-page-id");

        var bad = () => PlaybookRowSeed.PartsAsync(Factory, id, PlaybookSeedPart.PromptWithPage(page));

        await bad.ShouldThrowAsync<DbUpdateException>();
    }

    [Test]
    public async Task Pages_WhenShortNameReusedAfterDelete_ShouldSave()
    {
        var first = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "reused-page");
        await PageRowSeed.DeletedAsync(Factory, first);

        var second = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "reused-page");

        second.ShouldNotBe(first);
    }

    [Test]
    public async Task Pages_WhenShortNameDuplicateAmongLive_ShouldBeRefusedByIndex()
    {
        await PageRowSeed.PageAsync(Factory, TestUser.Sam, "dupe-page");

        var again = () => PageRowSeed.PageAsync(Factory, TestUser.Sam, "dupe-page");

        await again.ShouldThrowAsync<DbUpdateException>();
        (await PageRowSeed.PageAsync(Factory, TestUser.Alex, "dupe-page")).ShouldStartWith("pg_");
    }
}
