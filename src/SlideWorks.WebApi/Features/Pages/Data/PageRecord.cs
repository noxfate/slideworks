using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Pages.Data;

// A block of prompt text that playbooks pull in as a part (SW-1430 C1). Text only (D5), never versioned (D1), soft-deleted
// by DeletedAt.
public class PageRecord
{
    public const string ID_PREFIX = "pg_";

    // "pg_" plus 12 characters from the DeckIds alphabet.
    public required string Id { get; set; }

    public Guid OwnerId { get; set; }

    public required string Name { get; set; }

    // Unique per owner among the live pages.
    public required string ShortName { get; set; }

    public required string Purpose { get; set; }

    public required string Text { get; set; }

    public Visibility Visibility { get; set; }

    // Set when Visibility changes (D17); a part that goes missing says since when.
    public DateTimeOffset? VisibilityChangedAt { get; set; }

    // Starts at 1; goes up by 1 on every edit (not on a visibility change).
    public long Revision { get; set; } = 1;

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public string UpdatedByName { get; set; } = "";

    public ActorVia UpdatedVia { get; set; }

    public DateTimeOffset? DeletedAt { get; set; }
}
