using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Pages;

// SW-1430's Measure (D12, D26): the SQL under "Public pages used in someone else's playbook" in docs/measures.md, read from
// the file as written and run through the app's own connection on whichever tier the run uses (SQLite, or Postgres with
// SLIDEWORKS_TEST_DB=postgres). The database is shared by the fixture, so each test reads the counts before and after it
// seeds its own rows and asserts the difference.
[TestFixture]
public partial class PageMeasuresSqlTests : ApiTestFixture
{
    private const string MEASURES = "docs/measures.md";
    private const string SECTION = "## Page reuse (SW-1430)";
    private const string HEADING = "### Public pages used in someone else's playbook";

    [Test]
    public async Task PageReuseSql_WhenPublicPageInOthersPlaybook_ShouldCountIt()
    {
        var before = await RunAsync();
        var page = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "reuse-counted", visibility: Visibility.Public);
        var playbook = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Alex, "reuse-counted-pb");
        await PlaybookRowSeed.PartsAsync(Factory, playbook, new PlaybookSeedPart(page, "Seeded page"), new PlaybookSeedPart());

        var after = await RunAsync();

        (after.Pages - before.Pages).ShouldBe(1);
        (after.Playbooks - before.Playbooks).ShouldBe(1);
    }

    [Test]
    public async Task PageReuseSql_WhenOnlyOwnersPlaybooks_ShouldNotCount()
    {
        var before = await RunAsync();
        var page = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "reuse-own", visibility: Visibility.Public);
        var playbook = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Sam, "reuse-own-pb");
        await PlaybookRowSeed.PartsAsync(Factory, playbook, new PlaybookSeedPart(page, "Seeded page"), new PlaybookSeedPart());

        var after = await RunAsync();

        after.ShouldBe(before);
    }

    [Test]
    public async Task PageReuseSql_WhenPageIsPrivate_ShouldNotCount()
    {
        var before = await RunAsync();
        var page = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "reuse-private");
        await UsedByAsync(TestUser.Alex, "reuse-private-pb", page);

        (await RunAsync()).ShouldBe(before);
    }

    [Test]
    public async Task PageReuseSql_WhenPageIsDeleted_ShouldNotCount()
    {
        var before = await RunAsync();
        var page = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "reuse-deleted", visibility: Visibility.Public);
        await UsedByAsync(TestUser.Alex, "reuse-deleted-pb", page);
        await PageRowSeed.DeletedAsync(Factory, page);

        (await RunAsync()).ShouldBe(before);
    }

    [Test]
    public async Task PageReuseSql_WhenPlaybookIsDeleted_ShouldNotCount()
    {
        var before = await RunAsync();
        var page = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "reuse-live", visibility: Visibility.Public);
        var playbook = await UsedByAsync(TestUser.Mira, "reuse-gone-pb", page);
        await PlaybookRowSeed.DeletedAsync(Factory, playbook);

        (await RunAsync()).ShouldBe(before);
    }

    private async Task<string> UsedByAsync(TestUser owner, string shortName, string pageId)
    {
        var playbook = await PlaybookRowSeed.PlaybookAsync(Factory, owner, shortName);
        await PlaybookRowSeed.PartsAsync(Factory, playbook, new PlaybookSeedPart(pageId, "Seeded page"), new PlaybookSeedPart());
        return playbook;
    }

    private async Task<(long Pages, long Playbooks)> RunAsync()
    {
        using var scope = Factory.Services.CreateScope();
        var connection = scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.GetDbConnection();
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = MeasureSql();
        await using var reader = await command.ExecuteReaderAsync();
        (await reader.ReadAsync()).ShouldBeTrue("the Measure's SQL answered no row");
        return (Convert.ToInt64(reader.GetValue(reader.GetOrdinal("pages"))), Convert.ToInt64(reader.GetValue(reader.GetOrdinal("playbooks"))));
    }

    private static string MeasureSql()
    {
        var text = File.ReadAllText(Path.Combine(RepoRoot(), MEASURES));
        var section = text.IndexOf(SECTION, StringComparison.Ordinal);
        section.ShouldBeGreaterThanOrEqualTo(0, $"{MEASURES} has no '{SECTION}' section");
        var at = text.IndexOf(HEADING, section, StringComparison.Ordinal);
        at.ShouldBeGreaterThanOrEqualTo(0, $"'{SECTION}' in {MEASURES} has no '{HEADING}' heading");
        var match = SqlBlock().Match(text, at);
        match.Success.ShouldBeTrue($"'{HEADING}' in {MEASURES} has no ```sql block");
        return match.Groups["sql"].Value;
    }

    private static string RepoRoot()
    {
        for (var dir = new DirectoryInfo(TestContext.CurrentContext.TestDirectory); dir is not null; dir = dir.Parent)
        {
            if (File.Exists(Path.Combine(dir.FullName, MEASURES)))
            {
                return dir.FullName;
            }
        }
        throw new FileNotFoundException($"No {MEASURES} above {TestContext.CurrentContext.TestDirectory}");
    }

    [GeneratedRegex(@"```sql\r?\n(?<sql>.*?)```", RegexOptions.Singleline)]
    private static partial Regex SqlBlock();
}
