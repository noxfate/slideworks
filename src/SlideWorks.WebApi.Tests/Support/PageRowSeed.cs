using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Decks;
using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Pages.Data;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Tests.Support;

// Writes page rows straight to the database, for tests only (SW-1430 C1). It is the only place a test writes page rows, as
// PlaybookRowSeed is for playbooks. Stamps come from the app's clock. The owner is signed in through TestPeople.
public static class PageRowSeed
{
    // A page owned by `owner`. Returns its "pg_" id.
    public static async Task<string> PageAsync(
        WebApplicationFactory<ApiMarker> factory,
        TestUser owner,
        string shortName,
        string name = "Seeded page",
        string purpose = "Seeded purpose.",
        string text = "Seeded text.",
        Visibility visibility = Visibility.Private)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var user = await TestPeople.SignInAsync(scope.ServiceProvider, owner);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var now = scope.ServiceProvider.GetRequiredService<TimeProvider>().GetUtcNow();
        var page = new PageRecord
        {
            Id = PageRecord.ID_PREFIX + DeckIds.New(),
            OwnerId = user.Id,
            Name = name,
            ShortName = shortName,
            Purpose = purpose,
            Text = text,
            Visibility = visibility,
            CreatedAt = now,
            UpdatedAt = now,
            UpdatedByName = owner.Name,
            UpdatedVia = ActorVia.Web,
        };
        db.Pages.Add(page);
        await db.SaveChangesAsync();
        return page.Id;
    }

    // Changes the visibility and stamps VisibilityChangedAt from the app clock, as a real change does (D17).
    public static async Task VisibilityAsync(WebApplicationFactory<ApiMarker> factory, string pageId, Visibility visibility)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var page = await db.Pages.SingleAsync(p => p.Id == pageId);
        page.Visibility = visibility;
        page.VisibilityChangedAt = scope.ServiceProvider.GetRequiredService<TimeProvider>().GetUtcNow();
        await db.SaveChangesAsync();
    }

    public static async Task DeletedAsync(WebApplicationFactory<ApiMarker> factory, string pageId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var page = await db.Pages.SingleAsync(p => p.Id == pageId);
        page.DeletedAt = scope.ServiceProvider.GetRequiredService<TimeProvider>().GetUtcNow();
        await db.SaveChangesAsync();
    }

    // An edit by the owner, as the real store makes one: new text and/or name, Revision up by 1, UpdatedAt from the app clock.
    public static async Task EditAsync(WebApplicationFactory<ApiMarker> factory, string pageId, string? name = null, string? text = null)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var page = await db.Pages.SingleAsync(p => p.Id == pageId);
        page.Name = name ?? page.Name;
        page.Text = text ?? page.Text;
        page.Revision++;
        page.UpdatedAt = scope.ServiceProvider.GetRequiredService<TimeProvider>().GetUtcNow();
        await db.SaveChangesAsync();
    }
}
