using Agoda.IoC.Core;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Feedback.Views;

[RegisterPerRequest]
public class SlideCommentViews(IDisplayDates dates, ICurrentActor actor)
{
    public SlideCommentView From(SlideComment comment)
        => new(
            comment.Id,
            comment.AuthorName,
            IsOwn: comment.AuthorId == actor.PresenterId,
            comment.Text,
            comment.Status,
            dates.Format(comment.CreatedAt),
            comment.EditedAt is { } editedAt ? dates.Format(editedAt) : null);

    public DeckFeedbackView ForDeck(IReadOnlyList<SlideComment> comments, IReadOnlyDictionary<Guid, int> slideNumbers)
    {
        var bySlide = comments
            .GroupBy(c => c.SlideId)
            .OrderBy(g => slideNumbers.GetValueOrDefault(g.Key, 0))
            .Select(g => new SlideCommentGroup(
                slideNumbers.GetValueOrDefault(g.Key, 0),
                g.OrderBy(c => c.CreatedAt).Select(From).ToList()))
            .ToList();
        return new DeckFeedbackView(bySlide);
    }
}
