using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Decks;
using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Playbooks.Data;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Tests.Support;

// Writes playbook rows straight to the database, for tests only: a playbook, its parts, a notice row, a visibility and a soft delete.
// It lets a task test against playbooks without another task's code. It is the only place a test writes playbook rows, and
// the one exception to seeding through the routes or MCP. Stamps come from the app's clock. The owner is signed in through
// TestPeople, as every test person is.
public static class PlaybookRowSeed
{
    private static readonly JsonSerializerOptions JSON = new(JsonSerializerDefaults.Web);

    // A playbook (Private unless told) owned by `owner`. Returns its "pbk_" id.
    public static async Task<string> PlaybookAsync(
        WebApplicationFactory<ApiMarker> factory,
        TestUser owner,
        string shortName,
        string name = "Seeded playbook",
        string purpose = "Builds a seeded deck.",
        string prompt = "Build the deck from the data.",
        string? template = null,
        IReadOnlyList<PlaybookSeedInput>? inputs = null,
        Visibility visibility = Visibility.Private)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var user = await TestPeople.SignInAsync(scope.ServiceProvider, owner);
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var now = scope.ServiceProvider.GetRequiredService<TimeProvider>().GetUtcNow();
        var playbook = new PlaybookRecord
        {
            Id = PlaybookRecord.ID_PREFIX + DeckIds.New(),
            OwnerId = user.Id,
            Name = name,
            ShortName = shortName,
            Purpose = purpose,
            TemplateRef = template,
            Prompt = prompt,
            InputsJson = JsonSerializer.Serialize((inputs ?? []).Select(i => new { name = i.Name, description = i.Description, required = i.Required, example = i.Example }), JSON),
            Access = DeckSharing.Private,
            Visibility = visibility,
            CreatedAt = now,
            UpdatedAt = now,
            UpdatedByName = owner.Name,
            UpdatedVia = ActorVia.Web,
        };
        db.Playbooks.Add(playbook);
        await db.SaveChangesAsync();
        return playbook.Id;
    }

    public static async Task VisibilityAsync(WebApplicationFactory<ApiMarker> factory, string playbookId, Visibility visibility)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var playbook = await db.Playbooks.SingleAsync(p => p.Id == playbookId);
        playbook.Visibility = visibility;
        await db.SaveChangesAsync();
    }

    // Writes the playbook's part rows at positions 0..n-1, replacing none: a playbook is seeded without parts first.
    public static async Task PartsAsync(WebApplicationFactory<ApiMarker> factory, string playbookId, params PlaybookSeedPart[] parts)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        for (var position = 0; position < parts.Length; position++)
        {
            var part = parts[position];
            db.PlaybookParts.Add(new PlaybookPartRecord
            {
                PlaybookId = playbookId,
                Position = position,
                Kind = part.Kind ?? (part.PageId is null ? PlaybookPartKind.Prompt : PlaybookPartKind.Page),
                PageId = part.PageId,
                PageName = part.PageName,
            });
        }
        await db.SaveChangesAsync();
    }

    // The one-time notice row the migration writes for a playbook that was Link or Named (D16).
    public static async Task VisibilityChangeAsync(WebApplicationFactory<ApiMarker> factory, string playbookId, string wasAccess, int namedCount)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var ownerId = await db.Playbooks.Where(p => p.Id == playbookId).Select(p => p.OwnerId).SingleAsync();
        db.PlaybookVisibilityChanges.Add(new PlaybookVisibilityChange { PlaybookId = playbookId, OwnerId = ownerId, WasAccess = wasAccess, NamedCount = namedCount });
        await db.SaveChangesAsync();
    }

    // Only the migration test needs a viewer row and an Access level; nothing reads them any more (D14).
    public static async Task ViewerAsync(WebApplicationFactory<ApiMarker> factory, string playbookId, string email)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.PlaybookViewers.Add(new PlaybookViewer { PlaybookId = playbookId, Email = email.Trim().ToLowerInvariant() });
        await db.SaveChangesAsync();
    }

    public static async Task AccessAsync(WebApplicationFactory<ApiMarker> factory, string playbookId, DeckSharing level)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var playbook = await db.Playbooks.SingleAsync(p => p.Id == playbookId);
        playbook.Access = level;
        await db.SaveChangesAsync();
    }

    public static async Task DeletedAsync(WebApplicationFactory<ApiMarker> factory, string playbookId)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var playbook = await db.Playbooks.SingleAsync(p => p.Id == playbookId);
        playbook.DeletedAt = scope.ServiceProvider.GetRequiredService<TimeProvider>().GetUtcNow();
        await db.SaveChangesAsync();
    }
}
