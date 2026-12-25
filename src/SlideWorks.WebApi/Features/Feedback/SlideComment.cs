namespace SlideWorks.WebApi.Features.Feedback;

public class SlideComment
{
    public Guid Id { get; set; }

    public required string DeckId { get; set; }

    public Guid SlideId { get; set; }

    public Guid AuthorId { get; set; }

    public required string AuthorName { get; set; }

    public required string Text { get; set; }

    // "open" | "resolved" | "rejected"
    public required string Status { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset? EditedAt { get; set; }

    public DateTimeOffset? StatusAt { get; set; }

    // Soft-deleted by the author; excluded by the query filter.
    public DateTimeOffset? DeletedAt { get; set; }
}
