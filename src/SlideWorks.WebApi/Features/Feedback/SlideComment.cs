namespace SlideWorks.WebApi.Features.Feedback;

public class SlideComment
{
    public Guid Id { get; set; }
    public required string DeckId { get; set; }
    public Guid SlideId { get; set; }
    public Guid AuthorId { get; set; }
    public required string AuthorName { get; set; }
    public required string Text { get; set; }
    public required string Status { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? EditedAt { get; set; }
    public DateTimeOffset? StatusAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}
