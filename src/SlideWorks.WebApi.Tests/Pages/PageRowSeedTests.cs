using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Infrastructure.Identity;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Pages;

[TestFixture]
public class PageRowSeedTests : ApiTestFixture
{
    [Test]
    public async Task Seed_WhenAPageIsWritten_ShouldReadBack()
    {
        var id = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "house-rules", name: "House rules", purpose: "Deck rules.", text: "Keep it short.");

        var page = await ReadAsync(id);

        id.ShouldMatch("^pg_[0-9A-Za-z]{12}$");
        page.ShortName.ShouldBe("house-rules");
        page.Name.ShouldBe("House rules");
        page.Purpose.ShouldBe("Deck rules.");
        page.Text.ShouldBe("Keep it short.");
        page.Visibility.ShouldBe(Visibility.Private);
        page.VisibilityChangedAt.ShouldBeNull();
        page.Revision.ShouldBe(1);
        page.CreatedAt.ShouldBe(Clock.GetUtcNow());
        page.UpdatedByName.ShouldBe(TestUser.Sam.Name);
        page.UpdatedVia.ShouldBe(ActorVia.Web);
        page.DeletedAt.ShouldBeNull();
    }

    [Test]
    public async Task PageRowSeed_WhenVisibilityChanged_ShouldStampVisibilityChangedAt()
    {
        var id = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "stamped-page");
        Clock.Advance(TimeSpan.FromMinutes(5));

        await PageRowSeed.VisibilityAsync(Factory, id, Visibility.Public);
        var page = await ReadAsync(id);

        page.Visibility.ShouldBe(Visibility.Public);
        page.VisibilityChangedAt.ShouldBe(Clock.GetUtcNow());
        page.UpdatedAt.ShouldBeLessThan(Clock.GetUtcNow());
        page.Revision.ShouldBe(1);
    }

    [Test]
    public async Task Seed_WhenDeleted_ShouldStampDeletedAt()
    {
        var id = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "deleted-page");
        await PageRowSeed.DeletedAsync(Factory, id);

        (await ReadAsync(id)).DeletedAt.ShouldBe(Clock.GetUtcNow());
    }

    private async Task<Features.Pages.Data.PageRecord> ReadAsync(string id)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Pages.AsNoTracking().SingleAsync(p => p.Id == id);
    }
}
