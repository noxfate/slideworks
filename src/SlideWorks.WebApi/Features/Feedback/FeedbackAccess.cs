using Agoda.IoC.Core;
using SlideWorks.WebApi.Features.Sharing;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Feedback;

[RegisterPerRequest]
public class FeedbackAccess(IDeckAccess access, ICurrentActor actor)
{
    // Throws NotFoundException if the deck doesn't exist or the caller can't edit it.
    public async Task RequireEditAsync(string deckId)
    {
        if (!await access.CanEditAsync(deckId, actor))
        {
            throw new NotFoundException("Deck not found");
        }
    }

    // Throws NotFoundException if the deck doesn't exist; 403-mapping ConflictException if the caller is not the owner.
    public async Task RequireOwnerAsync(string deckId)
    {
        if (!await access.CanEditAsync(deckId, actor))
        {
            throw new NotFoundException("Deck not found");
        }
        if (!await access.IsOwnerAsync(deckId, actor))
        {
            throw new ForbiddenException("only the deck owner can do this");
        }
    }

    // The caller's presenter id; throws if anonymous.
    public Guid RequireActorId()
        => actor.PresenterId ?? throw new BadRequestException("sign in required");

    // The caller's display name.
    public string ActorName()
        => actor.Name ?? "";
}
