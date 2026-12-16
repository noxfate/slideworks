namespace SlideWorks.WebApi.Features.Playbooks.Data;

// The one-time notice that SW-1405's sharing became Private or Public (SW-1430 D3, D16): one row for each playbook that was
// Link or Named. The migration writes it; DismissedAt is stamped when the owner dismisses the notice.
public class PlaybookVisibilityChange
{
    public required string PlaybookId { get; set; }

    public Guid OwnerId { get; set; }

    // "Link" or "Named".
    public required string WasAccess { get; set; }

    // The playbook's viewer rows when it was migrated.
    public int NamedCount { get; set; }

    public DateTimeOffset? DismissedAt { get; set; }
}
