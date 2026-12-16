using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Tests.Support.Storage;

namespace SlideWorks.WebApi.Tests.Live;

// Builds a database as SW-1405 left it, with playbooks in it, then applies AddPages. No host starts: a migration can only be
// tested against rows that already exist, so these rows go in with SQL (as JoinCodeMigrationTests does).
[TestFixture]
[SqliteOnly("applies migrations to a raw SQLite file")]
public class AddPagesMigrationTests
{
    private string _dbPath = null!;

    [SetUp]
    public void CreateDatabasePath() => _dbPath = Path.Combine(Path.GetTempPath(), $"sw-migration-{Guid.NewGuid():N}.db");

    [TearDown]
    public void DeleteDatabase()
    {
        SqliteConnection.ClearAllPools();
        File.Delete(_dbPath);
    }

    [Test]
    public async Task Migration_WhenLinkAndNamedPlaybooksExist_ShouldMapToPublicAndPrivateAndWriteNotices()
    {
        await using var db = new SqliteAppDbContext(new DbContextOptionsBuilder<SqliteAppDbContext>().UseSqlite($"Data Source={_dbPath}").Options);
        var migrator = db.GetService<IMigrator>();
        var all = db.Database.GetMigrations().ToList();
        var addPages = all.Single(m => m.EndsWith("_AddPages", StringComparison.Ordinal));
        await migrator.MigrateAsync(all[all.IndexOf(addPages) - 1]);
        var sam = Guid.NewGuid().ToString().ToUpperInvariant();
        var alex = Guid.NewGuid().ToString().ToUpperInvariant();
        await InsertUserAsync(db, sam, "sam@example.com", "Sam", "sub-1");
        await InsertUserAsync(db, alex, "alex@example.com", "Alex", "sub-2");
        await InsertPlaybookAsync(db, "pbk_private0001", sam, "Private", deleted: false);
        await InsertPlaybookAsync(db, "pbk_link00000001", sam, "Link", deleted: false);
        await InsertPlaybookAsync(db, "pbk_named0000001", sam, "Named", deleted: false);
        await InsertPlaybookAsync(db, "pbk_namedgone001", alex, "Named", deleted: true);
        await InsertViewerAsync(db, "pbk_named0000001", "alex@example.com");
        await InsertViewerAsync(db, "pbk_named0000001", "mira@example.com");
        await InsertViewerAsync(db, "pbk_link00000001", "alex@example.com");

        await migrator.MigrateAsync();

        var visibility = (await db.Database.SqlQueryRaw<string>("SELECT Id || ':' || Visibility AS Value FROM Playbooks ORDER BY Id").ToListAsync());
        visibility.ShouldBe(["pbk_link00000001:Public", "pbk_named0000001:Private", "pbk_namedgone001:Private", "pbk_private0001:Private"]);
        var notices = await db.Database.SqlQueryRaw<string>(
            "SELECT PlaybookId || ':' || OwnerId || ':' || WasAccess || ':' || NamedCount || ':' || COALESCE(DismissedAt, 'open') AS Value FROM PlaybookVisibilityChanges ORDER BY PlaybookId").ToListAsync();
        notices.ShouldBe([$"pbk_link00000001:{sam}:Link:1:open", $"pbk_named0000001:{sam}:Named:2:open"]);
        // Access and the viewer rows stay, unread (D14).
        (await db.Database.SqlQueryRaw<string>("SELECT Access AS Value FROM Playbooks WHERE Id = 'pbk_named0000001'").SingleAsync()).ShouldBe("Named");
        (await db.Database.SqlQueryRaw<int>("SELECT COUNT(*) AS Value FROM PlaybookViewers").SingleAsync()).ShouldBe(3);
        (await db.Database.GetPendingMigrationsAsync()).ShouldBeEmpty();
    }

    private static Task InsertUserAsync(SqliteAppDbContext db, string id, string email, string name, string subject)
        => db.Database.ExecuteSqlRawAsync(
            "INSERT INTO Users (Id, Email, Name, NameSetByPerson, GoogleSubject, CreatedAt, Access, IsAdmin) VALUES ({0}, {1}, {2}, 0, {3}, 0, 'Approved', 0)", id, email, name, subject);

    private static Task InsertPlaybookAsync(SqliteAppDbContext db, string id, string owner, string access, bool deleted)
        => db.Database.ExecuteSqlRawAsync(
            "INSERT INTO Playbooks (Id, OwnerId, Name, ShortName, Purpose, Prompt, InputsJson, Access, Revision, CreatedAt, UpdatedAt, UpdatedByName, UpdatedVia, DeletedAt) "
            + "VALUES ({0}, {1}, 'Name', {2}, 'Purpose', 'Prompt', '[]', {3}, 1, 0, 0, 'Sam', 'Web', {4})",
            id, owner, id[4..], access, deleted ? 1 : null!);

    private static Task InsertViewerAsync(SqliteAppDbContext db, string playbookId, string email)
        => db.Database.ExecuteSqlRawAsync("INSERT INTO PlaybookViewers (PlaybookId, Email) VALUES ({0}, {1})", playbookId, email);
}
