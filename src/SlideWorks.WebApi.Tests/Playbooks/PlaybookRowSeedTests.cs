using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Decks;
using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Playbooks.Data;
using SlideWorks.WebApi.Infrastructure.Identity;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Playbooks;

[TestFixture]
public class PlaybookRowSeedTests : ApiTestFixture
{
    [Test]
    public async Task Seed_WhenAPlaybookIsWritten_ShouldReadBack()
    {
        var id = await PlaybookRowSeed.PlaybookAsync(
            Factory, TestUser.Sam, "sprint-review", template: "tpl_abc", visibility: Visibility.Public,
            inputs: [new PlaybookSeedInput("sprint", "The sprint number", true, "10")]);
        await PlaybookRowSeed.ViewerAsync(Factory, id, " Alex@Team.Example ");

        await using var scope = Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var playbook = await db.Playbooks.AsNoTracking().SingleAsync(p => p.Id == id);
        var owner = await db.Users.AsNoTracking().SingleAsync(u => u.Id == playbook.OwnerId);
        var viewer = await db.PlaybookViewers.AsNoTracking().SingleAsync(v => v.PlaybookId == id);

        id.ShouldMatch("^pbk_[0-9A-Za-z]{12}$");
        owner.Email.ShouldBe(TestUser.Sam.Email);
        playbook.ShortName.ShouldBe("sprint-review");
        playbook.TemplateRef.ShouldBe("tpl_abc");
        playbook.Visibility.ShouldBe(Visibility.Public);
        playbook.Access.ShouldBe(DeckSharing.Private);
        playbook.Revision.ShouldBe(1);
        playbook.CreatedAt.ShouldBe(Clock.GetUtcNow());
        playbook.UpdatedAt.ShouldBe(Clock.GetUtcNow());
        playbook.UpdatedByName.ShouldBe(TestUser.Sam.Name);
        playbook.UpdatedVia.ShouldBe(ActorVia.Web);
        playbook.DeletedAt.ShouldBeNull();
        playbook.InputsJson.ShouldBe("""[{"name":"sprint","description":"The sprint number","required":true,"example":"10"}]""");
        viewer.Email.ShouldBe("alex@team.example");
    }

    [Test]
    public async Task Seed_WhenVisibilityIsSetAndTheRowDeleted_ShouldReadBack()
    {
        var id = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Sam, "to-delete");
        await PlaybookRowSeed.VisibilityAsync(Factory, id, Visibility.Public);
        await PlaybookRowSeed.DeletedAsync(Factory, id);

        await using var scope = Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var playbook = await db.Playbooks.AsNoTracking().SingleAsync(p => p.Id == id);

        playbook.Visibility.ShouldBe(Visibility.Public);
        playbook.DeletedAt.ShouldBe(Clock.GetUtcNow());
        playbook.InputsJson.ShouldBe("[]");
    }

    [Test]
    public async Task Seed_WhenPartsAndANoticeAreWritten_ShouldReadBack()
    {
        var page = await PageRowSeed.PageAsync(Factory, TestUser.Alex, "house-rules", name: "House rules", visibility: Visibility.Public);
        var id = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Sam, "with-parts");
        await PlaybookRowSeed.PartsAsync(Factory, id, PlaybookSeedPart.Page(page, "House rules"), PlaybookSeedPart.Prompt());
        await PlaybookRowSeed.VisibilityChangeAsync(Factory, id, "Named", 2);

        await using var scope = Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var parts = await db.PlaybookParts.AsNoTracking().Where(p => p.PlaybookId == id).OrderBy(p => p.Position).ToListAsync();
        var change = await db.PlaybookVisibilityChanges.AsNoTracking().SingleAsync(c => c.PlaybookId == id);

        parts.Select(p => (p.Position, p.Kind, p.PageId, p.PageName)).ShouldBe(
            [(0, PlaybookPartKind.Page, page, "House rules"), (1, PlaybookPartKind.Prompt, null, null)]);
        change.WasAccess.ShouldBe("Named");
        change.NamedCount.ShouldBe(2);
        change.DismissedAt.ShouldBeNull();
    }
}
