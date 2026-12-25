using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Activity;
using SlideWorks.WebApi.Features.Slides;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;
using SlideWorks.WebApi.Realtime;

namespace SlideWorks.WebApi.Features.Feedback;

[RegisterPerRequest(For = typeof(ISlideComments))]
public class SlideComments(AppDbContext db, TimeProvider clock, IDeckEvents deckEvents, IActivityLog activityLog, ICurrentActor actor) : ISlideComments
{
    public async Task<IReadOnlyList<SlideComment>> ListForDeckAsync(string deckId)
    {
        var list = await db.SlideComments.AsNoTracking()
            .Where(c => c.DeckId == deckId)
            .OrderBy(c => c.CreatedAt)
            .ToListAsync();
        return list;
    }

    public async Task<SlideComment> AddAsync(string deckId, int slideNumber, Guid authorId, string authorName, string text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            throw new BadRequestException("text required");
        }
        var slide = await RequireSlideAsync(deckId, slideNumber);
        var now = clock.GetUtcNow();
        var comment = new SlideComment
        {
            Id = Guid.NewGuid(),
            DeckId = deckId,
            SlideId = slide.Id,
            AuthorId = authorId,
            AuthorName = authorName,
            Text = text,
            Status = CommentStatus.Open,
            CreatedAt = now,
        };
        db.SlideComments.Add(comment);
        await db.SaveChangesAsync();
        await deckEvents.PublishAsync(new DeckChanged(deckId));
        await activityLog.RecordAsync(deckId, ActivityEntry.By(actor, null, $"added feedback on slide {slideNumber}"));
        return comment;
    }

    public async Task<SlideComment> EditAsync(string deckId, int slideNumber, Guid commentId, Guid actorId, string text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            throw new BadRequestException("text required");
        }
        var slide = await RequireSlideAsync(deckId, slideNumber);
        var comment = await RequireCommentAsync(commentId, slide.Id);
        if (comment.Status != CommentStatus.Open)
        {
            throw new ConflictException("Comment is not open");
        }
        if (comment.AuthorId != actorId)
        {
            throw new BadRequestException("not your comment");
        }
        comment.Text = text;
        comment.EditedAt = clock.GetUtcNow();
        await db.SaveChangesAsync();
        await deckEvents.PublishAsync(new DeckChanged(deckId));
        return comment;
    }

    public async Task DeleteAsync(string deckId, int slideNumber, Guid commentId, Guid actorId)
    {
        var slide = await RequireSlideAsync(deckId, slideNumber);
        var comment = await RequireCommentAsync(commentId, slide.Id);
        if (comment.AuthorId != actorId)
        {
            throw new BadRequestException("not your comment");
        }
        comment.DeletedAt = clock.GetUtcNow();
        await db.SaveChangesAsync();
        await deckEvents.PublishAsync(new DeckChanged(deckId));
    }

    public async Task<SlideComment> ResolveAsync(string deckId, int slideNumber, Guid commentId)
    {
        var slide = await RequireSlideAsync(deckId, slideNumber);
        var comment = await RequireCommentAsync(commentId, slide.Id);
        if (comment.Status != CommentStatus.Open)
        {
            throw new ConflictException($"Comment is already {comment.Status}");
        }
        comment.Status = CommentStatus.Resolved;
        comment.StatusAt = clock.GetUtcNow();
        await db.SaveChangesAsync();
        await deckEvents.PublishAsync(new DeckChanged(deckId));
        return comment;
    }

    public async Task<SlideComment> RejectAsync(string deckId, int slideNumber, Guid commentId)
    {
        var slide = await RequireSlideAsync(deckId, slideNumber);
        var comment = await RequireCommentAsync(commentId, slide.Id);
        if (comment.Status != CommentStatus.Open)
        {
            throw new ConflictException($"Comment is already {comment.Status}");
        }
        comment.Status = CommentStatus.Rejected;
        comment.StatusAt = clock.GetUtcNow();
        await db.SaveChangesAsync();
        await deckEvents.PublishAsync(new DeckChanged(deckId));
        return comment;
    }

    private async Task<Slide> RequireSlideAsync(string deckId, int slideNumber)
    {
        var slide = await db.Slides.SingleOrDefaultAsync(s => s.DeckId == deckId && s.Position == slideNumber - 1 && s.DeletedAt == null);
        return slide ?? throw new NotFoundException($"Slide {slideNumber} not found");
    }

    private async Task<SlideComment> RequireCommentAsync(Guid commentId, Guid slideId)
    {
        var comment = await db.SlideComments.SingleOrDefaultAsync(c => c.Id == commentId && c.SlideId == slideId);
        return comment ?? throw new NotFoundException("Comment not found");
    }
}
