namespace SlideWorks.WebApi.Features.Feedback.Views;

public sealed record SlideCommentView(
    Guid Id,
    string Author,
    bool IsOwn,
    string Text,
    string Status,
    string CreatedAt,
    string? EditedAt);
