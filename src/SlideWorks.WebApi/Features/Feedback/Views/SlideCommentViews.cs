using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Slides;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Feedback.Views;

[RegisterPerRequest]
public class SlideCommentViews(AppDbContext db, ICurrentActor actor, IDisplayDates dates)
{
    public SlideCommentView From(SlideComment comment)
        => new(
            comment.Id,
            comment.AuthorName,
            IsOwn: comment.AuthorId == actor.PresenterId,
            comment.Text,
            comment.Status,
            dates.Format(comment.CreatedAt),
            comment.EditedAt == null ? null : dates.Format(comment.EditedAt.Value));

    public async Task<DeckFeedbackView> ForDeckAsync(string deckId, IReadOnlyList<SlideComment> comments)
    {
        var slides = await db.Slides.AsNoTracking()
            .Where(s => s.DeckId == deckId && s.DeletedAt == null)
            .OrderBy(s => s.Position)
            .Select(s => new { s.Id, Number = s.Position + 1 })
            .ToListAsync();

        var bySlide = comments.ToLookup(c => c.SlideId);
        var groups = slides
            .Where(s => bySlide[s.Id].Any())
            .Select(s => new SlideCommentGroup(s.Number, bySlide[s.Id].Select(From).ToList()))
            .ToList();

        return new DeckFeedbackView(groups);
    }
}
