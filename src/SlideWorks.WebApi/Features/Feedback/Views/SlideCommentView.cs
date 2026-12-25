namespace SlideWorks.WebApi.Features.Feedback.Views;

// One comment as the API and MCP return it. Dates are pre-formatted strings, never DateTimeOffset on the wire.
// IsOwn is true when the calling user is the comment's author.
public sealed record SlideCommentView(
    Guid Id,
    string Author,
    bool IsOwn,
    string Text,
    string Status,
    string CreatedAt,
    string? EditedAt);
