namespace SlideWorks.WebApi.Features.Feedback.Views;

public sealed record DeckFeedbackView(IReadOnlyList<SlideCommentGroup> Slides);
public sealed record SlideCommentGroup(int Number, IReadOnlyList<SlideCommentView> Comments);
