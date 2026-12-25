namespace SlideWorks.WebApi.Features.Feedback.Views;

// All non-deleted comments for a deck, grouped by 1-based slide number.
public sealed record DeckFeedbackView(IReadOnlyList<SlideCommentGroup> Slides);

public sealed record SlideCommentGroup(int Number, IReadOnlyList<SlideCommentView> Comments);
