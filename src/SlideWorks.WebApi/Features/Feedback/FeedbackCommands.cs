using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Activity;
using SlideWorks.WebApi.Features.Decks;
using SlideWorks.WebApi.Features.Feedback.Views;
using SlideWorks.WebApi.Features.Sharing;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;
using SlideWorks.WebApi.Realtime;

namespace SlideWorks.WebApi.Features.Feedback;

// The real IFeedbackCommands (SW-2070), over FeedbackInMemoryStore for now. Each write records one IActivityLog entry
// in its own transaction, then publishes one FeedbackChanged. Feedback writes never bump Deck.Revision (metadata, like
// activity itself). Every answer re-reads through IFeedbackReader, mirroring IQaSettings/QaController.
[RegisterPerRequest(For = typeof(IFeedbackCommands))]
public sealed class FeedbackCommands(
    FeedbackInMemoryStore store,
    IFeedbackReader reader,
    AppDbContext db,
    ICurrentActor actor,
    IDeckAccess access,
    IActivityLog activity,
    IDeckEvents events,
    TimeProvider clock) : IFeedbackCommands
{
    public const string SLIDE_NOT_FOUND = "Slide not found";

    public async Task<DeckFeedbackView> CreateAsync(string deckId, int slide, string body)
    {
        await RequireCommentAsync(deckId);
        var text = Required(body);
        var slideId = await SlideIdAsync(deckId, slide);
        var canEdit = await access.CanEditAsync(deckId, actor);
        var now = clock.GetUtcNow();
        store.Add(new FeedbackComment
        {
            Id = Guid.NewGuid(),
            DeckId = deckId,
            SlideId = slideId,
            AuthorEmail = actor.Email ?? "",
            AuthorName = actor.Name ?? "",
            Body = text,
            ApprovedAt = canEdit ? now : null,
            CreatedAt = now,
        });
        await RecordAsync(deckId, $"left feedback on slide {slide}");
        return await AnnouncedAsync(deckId);
    }

    public async Task<DeckFeedbackView> ReplyAsync(string deckId, Guid commentId, string body)
    {
        await RequireCommentAsync(deckId);
        var text = Required(body);
        var parent = RequireTopLevel(deckId, commentId);
        var now = clock.GetUtcNow();
        store.Add(new FeedbackComment
        {
            Id = Guid.NewGuid(),
            DeckId = deckId,
            SlideId = parent.SlideId,
            ParentId = parent.Id,
            AuthorEmail = actor.Email ?? "",
            AuthorName = actor.Name ?? "",
            Body = text,
            ApprovedAt = now,
            CreatedAt = now,
        });
        await RecordAsync(deckId, $"replied to feedback on slide {await SlideNumberAsync(parent.SlideId)}");
        return await AnnouncedAsync(deckId);
    }

    public async Task<DeckFeedbackView> ApproveAsync(string deckId, Guid commentId)
    {
        await RequireEditAsync(deckId);
        var comment = RequireTopLevel(deckId, commentId);
        comment.ApprovedAt = clock.GetUtcNow();
        comment.RejectedAt = null;
        comment.RejectionReason = null;
        await RecordAsync(deckId, $"approved feedback on slide {await SlideNumberAsync(comment.SlideId)}");
        return await AnnouncedAsync(deckId);
    }

    public async Task<DeckFeedbackView> RejectAsync(string deckId, Guid commentId, string? reason)
    {
        await RequireEditAsync(deckId);
        var comment = RequireTopLevel(deckId, commentId);
        comment.RejectedAt = clock.GetUtcNow();
        comment.RejectionReason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
        comment.ApprovedAt = null;
        await RecordAsync(deckId, $"rejected feedback on slide {await SlideNumberAsync(comment.SlideId)}");
        return await AnnouncedAsync(deckId);
    }

    public async Task<DeckFeedbackView> ReopenAsync(string deckId, Guid commentId)
    {
        await RequireCommentAsync(deckId);
        var comment = RequireOwnComment(deckId, commentId);
        if (comment.ResolvedAt is null)
        {
            // Idempotent: nothing to record or publish for an already-open comment.
            return await reader.GetAsync(deckId);
        }
        comment.ResolvedAt = null;
        await RecordAsync(deckId, $"reopened feedback on slide {await SlideNumberAsync(comment.SlideId)}");
        return await AnnouncedAsync(deckId);
    }

    private async Task RequireCommentAsync(string deckId)
    {
        if (!await access.CanCommentAsync(deckId, actor))
        {
            throw new NotFoundException(DeckReader.NOT_FOUND);
        }
    }

    private async Task RequireEditAsync(string deckId)
    {
        if (!await access.CanEditAsync(deckId, actor))
        {
            throw new NotFoundException(DeckReader.NOT_FOUND);
        }
    }

    // Unknown, or belonging to a different deck: both answer the same NotFoundException (the Feature's refusal rule).
    private FeedbackComment RequireOwnComment(string deckId, Guid commentId)
        => store.Find(deckId, commentId) ?? throw new NotFoundException(DeckReader.NOT_FOUND);

    // A reply (ParentId set) is refused the same way: it is not a valid target for a reply, an approval, a rejection or
    // a resolve/reopen.
    private FeedbackComment RequireTopLevel(string deckId, Guid commentId)
    {
        var comment = RequireOwnComment(deckId, commentId);
        if (comment.ParentId is not null)
        {
            throw new NotFoundException(DeckReader.NOT_FOUND);
        }
        return comment;
    }

    private async Task<Guid> SlideIdAsync(string deckId, int slide)
        => await db.Slides.AsNoTracking()
            .Where(s => s.DeckId == deckId && s.DeletedAt == null && s.Position == slide - 1)
            .Select(s => (Guid?)s.Id)
            .SingleOrDefaultAsync() ?? throw new NotFoundException(SLIDE_NOT_FOUND);

    private async Task<int> SlideNumberAsync(Guid slideId)
        => 1 + await db.Slides.AsNoTracking().Where(s => s.Id == slideId).Select(s => s.Position).SingleAsync();

    // These routes are reached only by a signed-in person (CanCommentAsync/CanEditAsync both require ActorKind.Person),
    // never an agent, so the activity entry never names a tool.
    private async Task RecordAsync(string deckId, string summary)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        await activity.RecordAsync(deckId, ActivityEntry.By(actor, tool: null, summary));
        await transaction.CommitAsync();
    }

    private async Task<DeckFeedbackView> AnnouncedAsync(string deckId)
    {
        await events.PublishAsync(new FeedbackChanged(deckId));
        return await reader.GetAsync(deckId);
    }

    private static string Required(string? body)
    {
        var trimmed = body?.Trim();
        return string.IsNullOrEmpty(trimmed) ? throw new BadRequestException("body: required") : trimmed;
    }
}
