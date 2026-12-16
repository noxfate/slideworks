using Agoda.IoC.Core;
using SlideWorks.WebApi.Features.Playbooks.Views;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Playbooks;

// IPlaybookJoined: the parts the actor can read, joined by PromptJoin, the one place text is joined.
[RegisterPerRequest(For = typeof(IPlaybookJoined))]
public sealed class PlaybookJoined(IPlaybookAccess access, IPlaybookParts parts) : IPlaybookJoined
{
    public async Task<PlaybookJoinedView> JoinedAsync(ICurrentActor actor, string id)
    {
        _ = await access.FindVisibleAsync(actor, id) ?? throw new NotFoundException($"No playbook {id}.");
        var resolved = await parts.ResolveAsync(actor, id);
        var text = PromptJoin.From(resolved);
        return new PlaybookJoinedView(
            text, text.Length,
            PromptJoin.Included(resolved).Count,
            resolved.Count(p => p.Missing is not null));
    }
}
