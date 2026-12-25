using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Sharing;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Feedback;

[RegisterPerRequest]
public class FeedbackAccess(AppDbContext db, IDeckAccess deckAccess, ICurrentActor actor)
{
    public async Task RequireEditAsync(string deckId)
    {
        if (!await deckAccess.CanEditAsync(deckId, actor))
        {
            throw new NotFoundException("Deck not found");
        }
    }

    public async Task RequireOwnerAsync(string deckId)
    {
        var exists = await db.Decks.AnyAsync(d => d.Id == deckId);
        if (!exists)
        {
            throw new NotFoundException("Deck not found");
        }
        if (!await deckAccess.IsOwnerAsync(deckId, actor))
        {
            throw new ForbiddenException("Only the deck owner can do this");
        }
    }

    public Task<Guid> ActorUserIdAsync()
    {
        var id = actor.PresenterId ?? throw new ForbiddenException("Sign in required");
        return Task.FromResult(id);
    }

    public string ActorName() => actor.Name ?? "";
}
